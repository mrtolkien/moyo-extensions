# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "polars"]
# ///
"""Writes the numbers that the 17lands extension shows, one file for each set and format, from 17Lands' public data sets.

    uv run data/17lands/build.py TRK:PremierDraft TRK:TradDraft

17Lands publishes these data sets for outside use (https://www.17lands.com/public_datasets, CC BY 4.0), and says that the
answers of its site's own API are for its site only. So the numbers here are as old as the data set: `to` is its last game.

Each file holds the same numbers three times, for the players of each group of ranks: `all`, `high` (diamond and mythic) and
`mythic`. A player's rank is the one they had in that game or draft. `colors` holds for each group a deck's main colours: games
won, games played. `cards` holds, by the card's number on Arena, n its name, r its rarity, and for each group:
  gih / oh / gns / gp: [won, played] for each copy in hand, in the opening hand, never seen, and in the deck; ata and alsa:
  the average pick it is taken at, and last seen at; by: `gih` for each colour pair of a deck.
"""

import csv
import gzip
import io
import json
import os
import shutil
import sys
import tempfile
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import polars as pl

SITE = "https://data.17landscapes.com/analysis_data"
HERE = Path(__file__).parent
CHUNK = 128 << 20
GROUPS = {"all": None, "high": ("diamond", "mythic"), "mythic": ("mythic",)}
PAIRS = ("WU", "UB", "BR", "RG", "WG", "WB", "BG", "UG", "UR", "WR")


def fetch(url: str, to: Path) -> Path:
    if not to.exists():
        # A name of its own, so that builds that run side by side never share it.
        part = to.with_suffix(f".{os.getpid()}.part")
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})) as answer, part.open("wb") as out:
            shutil.copyfileobj(answer, out, 1 << 20)
        part.rename(to)
    return to


def tables(path: Path, wanted, whole_drafts: bool):
    """The file in tables of about 128 MB, with only the columns that `wanted` keeps; a draft is never cut in two."""
    with gzip.open(path) as file:
        head = file.readline()
        names = next(csv.reader(io.StringIO(head.decode())))
        keep = [i for i, name in enumerate(names) if wanted(name)]
        counts = pl.col(r"^(pack_card|opening_hand|drawn|deck)_.*$").cast(pl.UInt8)
        left = b""
        while True:
            read = file.read(CHUNK)
            data = left + read
            if not data:
                return
            cut = len(data) if not read else data.rfind(b"\n") + 1
            if read and whole_drafts:
                last = data[data.rfind(b"\n", 0, cut - 1) + 1 : cut]
                first = data.find(b"," + last.split(b",")[2] + b",")
                cut = data.rfind(b"\n", 0, first) + 1
            left = data[cut:]
            if cut:
                yield pl.read_csv(head + data[:cut], columns=keep, infer_schema=False).rename(lambda n: n.replace('""', '"')).with_columns(counts)


def grouped(table: pl.DataFrame):
    """Each group of ranks with the rows of `table` that it holds."""
    rank = table["rank"].fill_null("").str.to_lowercase()
    for group, ranks in GROUPS.items():
        yield group, np.ones(len(table), dtype=bool) if ranks is None else rank.is_in(ranks).to_numpy()


def games(path: Path, event: str):
    """By group of ranks: the sums of each kind of number, `gih` for each colour pair, and the decks' colours."""
    sums: dict = defaultdict(lambda: 0)
    colors: dict = defaultdict(lambda: np.zeros(2, dtype=np.int64))
    by: dict = defaultdict(lambda: 0)
    cards, last = [], ""
    plain = {"event_type", "game_time", "main_colors", "rank", "won"}
    for t in tables(path, lambda n: n in plain or n.startswith(("opening_hand_", "drawn_", "deck_")), False):
        t = t.filter(pl.col("event_type") == event)
        if t.is_empty():
            continue
        cards = [n[5:] for n in t.columns if n.startswith("deck_")]
        of = lambda kind: t.select([f"{kind}_{c}" for c in cards]).fill_null(0).to_numpy().astype(np.float32)
        opening, drawn, deck = of("opening_hand"), of("drawn"), of("deck")
        won = (t["won"] == "True").to_numpy().astype(np.float32)
        last = max(last, t["game_time"].max())
        # A tutored card can be seen more often than the deck holds it: never below none.
        kinds = {"gih": opening + drawn, "oh": opening, "gns": np.maximum(deck - opening - drawn, 0), "gp": deck}
        main = t["main_colors"].fill_null("").to_numpy()
        for group, rows in grouped(t):
            for kind, count in kinds.items():
                sums[group, kind] = sums[group, kind] + np.stack([won[rows] @ count[rows], count[rows].sum(0, dtype=np.float64)])
            for color in np.unique(main):
                mine = rows & (main == color)
                colors[group, color] += [int(won[mine].sum()), int(mine.sum())]
                if color in PAIRS:
                    count = kinds["gih"][mine]
                    by[group, color] = by[group, color] + np.stack([won[mine] @ count, count.sum(0, dtype=np.float64)])
    return cards, sums, by, colors, last[:10]


def picks(path: Path, event: str):
    seen: dict = defaultdict(lambda: np.zeros(2))
    taken: dict = defaultdict(lambda: np.zeros(2))
    plain = {"event_type", "draft_id", "pack_number", "pick_number", "pick", "rank"}
    for t in tables(path, lambda n: n in plain or n.startswith("pack_card_"), True):
        t = t.filter(pl.col("event_type") == event)
        if t.is_empty():
            continue
        at = t["pick_number"].cast(pl.Int32).to_numpy() + 1
        for group, rows in grouped(t):
            for name, total, count in t.select("pick", pl.Series("at", at)).filter(rows).group_by("pick").agg(pl.col("at").sum(), pl.len()).iter_rows():
                taken[group, name] += [total, count]
        cards = [n[10:] for n in t.columns if n.startswith("pack_card_")]
        there = (t.select([f"pack_card_{c}" for c in cards]).fill_null(0).to_numpy() > 0) * at[:, None].astype(np.uint8)
        # One pack comes back after a round of the table's eight seats: a card's last sight is counted for each pack that
        # passed, which gives the site's own "average last seen at" within about 0.1.
        pack = pl.DataFrame({"pack": t["draft_id"] + t["pack_number"], "seat": (at - 1) % 8}).select(pl.struct("pack", "seat").rank("dense"))["pack"].to_numpy()
        order = np.argsort(pack, kind="stable")
        pack = pack[order]
        first = np.flatnonzero(np.r_[True, pack[1:] != pack[:-1]])
        latest = np.maximum.reduceat(there[order], first, axis=0)
        # A draft has one rank, so the rank of a pack's first row is the pack's.
        for group, rows in grouped(t):
            mine = latest[rows[order][first]]
            for name, total, count in zip(cards, mine.sum(0, dtype=np.int64), (mine > 0).sum(0)):
                seen[group, name] += [total, count]
    return seen, taken


def build(job: str, folder: Path) -> str:
    code, event = job.split(":")
    listed = json.loads(fetch("https://www.17lands.com/api/public_datasets", folder / "list.json").read_text())
    rows = listed if isinstance(listed, list) else listed["data"]
    urls = next(r["urls"] for r in rows if r["expansion"] == code and r["event_type"] in (event, f"{event}Combined"))
    with ThreadPoolExecutor(2) as pool:
        game = pool.submit(lambda: games(fetch(urls["game"], folder / f"{code}.{event}.game.gz"), event))
        draft = pool.submit(lambda: picks(fetch(urls["draft"], folder / f"{code}.{event}.draft.gz"), event))
        (cards, sums, by, colors, last), (seen, taken) = game.result(), draft.result()
    # A card's number on Arena: the set's own printing first, else the newest one (a bonus sheet has another set's code).
    known: dict = {}
    for row in csv.DictReader(fetch(f"{SITE}/cards/cards.csv", folder / "cards.csv").open(encoding="utf-8")):
        rank = (row["expansion"] == code, row["is_booster"] == "True", int(row["id"]))
        if rank > known.get(row["name"], ((False, False, -1),))[0]:
            known[row["name"]] = (rank, row)
    mean = lambda pair: round(float(pair[0] / pair[1]), 2) if pair[1] else None
    out = {}
    for i, name in enumerate(cards):
        if name not in known or known[name][1]["rarity"] == "basic":
            continue
        pair = lambda table: [int(table[0][i]), int(table[1][i])]
        card = {"n": name, "r": known[name][1]["rarity"]}
        for group in GROUPS:
            card[group] = {kind: pair(table) for (of, kind), table in sums.items() if of == group}
            card[group] |= {"ata": mean(taken[group, name]), "alsa": mean(seen[group, name])}
            card[group]["by"] = {c: pair(by[group, c]) for c in PAIRS if (group, c) in by and by[group, c][1][i]}
        out[known[name][1]["id"]] = card
    decks = {group: {c: v.tolist() for (of, c), v in sorted(colors.items()) if of == group and c and v[1]} for group in GROUPS}
    file = {"set": code, "format": event, "to": last, "colors": decks, "cards": out}
    path = HERE / f"{code}.{event}.json"
    path.write_text(json.dumps(file, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return f"{path.name}: {len(out)} cards, {sum(v[1] for v in decks['all'].values())} games to {last}, {path.stat().st_size // 1024} KB"


if __name__ == "__main__":
    folder = Path(tempfile.gettempdir()) / "17lands-data"
    folder.mkdir(exist_ok=True)
    for job in sys.argv[1:]:
        print(build(job, folder), flush=True)
