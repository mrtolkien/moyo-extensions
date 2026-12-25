// What the four cards draw, from the address of a page of 17Lands. The numbers of a card and of the deck colours come from the
// files of `data/17lands` in this extension's repository, which `build.py` there makes from the data sets that 17Lands
// publishes for outside use: the site marks the answers of its own API as for its site only. A draft comes from 17Lands
// itself, by the ID in its link, as the page of the draft reads it. The writer's device asks: a reader's device asks nothing.
import { base64Of, isWebp, packed } from "./pictures";
import { byCost, type CardNumbers, type CardStats, type ColorNumbers, type ColorStats, type Counted, type Deck, lackedOf, type Named, type PickSeen, type Rank, RANKS, type Record2 } from "./stats";

const DATA = "https://raw.githubusercontent.com/mrtolkien/moyo-extensions/main/data/17lands";

/**
 * How long the page's answer may take, and until when pictures are waited for, in milliseconds from the start. Moyo stops the
 * hidden run after 10 seconds, which also hold the start of the extension and the packing of the pictures: a card goes in time
 * with the pictures that came, and the others show as names.
 */
const ANSWER_BY = 5000;
const PICTURES_BY = 6500;

/** The most bytes of a card's picture. */
const MOST_PICTURE = 200 * 1024;

/**
 * A win rate of fewer games says little: 17Lands' own table hides it under 500. The high ranks play far fewer games, so they
 * show from 200, which leaves about 3 points of chance each way: the card says how often it was drawn. So does a colour pair.
 */
const ENOUGH: Record<Rank, number> = { all: 500, high: 200, mythic: 200 };
const ENOUGH_IN_PAIR = 100;

/** The part of all the decks from which colours other than a pair have their own row. */
const COMMON = 0.02;
/** How many such rows a card on a phone has room for, under the ten pairs. */
const OTHERS = 3;

const COLUMNS = 24;

type Counts = { gih: Record2; oh: Record2; gns: Record2; gp: Record2; ata: number | null; alsa: number | null; by: Record<string, Record2> };
export type CardOfFile = { n: string; r: string } & Record<Rank, Counts>;
export type SetFile = { set: string; format: string; to: string; colors: Record<Rank, Record<string, Record2>>; cards: Record<string, CardOfFile> };

export type Wanted =
  | { page: "card"; set: string; format: string; id: string }
  | { page: "colors"; set: string; format: string }
  | { page: "deck"; id: string; deck?: number }
  | { page: "pick"; id: string; pack: number; pick: number };

/** What the page at `url` shows, or none for a page that the extension does not draw. */
export function wantedOf(url: string): Wanted | undefined {
  const at = new URL(url);
  const of = (name: string) => at.searchParams.get(name) ?? "";
  const [, page, rest, last] = at.pathname.split("/");
  const draft = (id: string | undefined, deck: string | undefined): Wanted | undefined =>
    id && /^[0-9a-f]{32}$/.test(id) ? { page: "deck", id, ...(deck && /^\d{1,2}$/.test(deck) ? { deck: Number(deck) } : {}) } : undefined;
  if (page === "history") return draft(...(of("deck").split("/") as [string, string?]));
  if (page === "deck") return draft(rest, last);
  if (page === "draft") {
    // The site opens the first pick when the address names none.
    const n = (part: string | undefined) => (part && /^\d{1,2}$/.test(part) ? Math.max(1, Number(part)) : 1);
    return draft(rest, undefined) ? { page: "pick", id: rest!, pack: n(last), pick: n(at.pathname.split("/")[4]) } : undefined;
  }
  if (page && ["details", "pool", "picks"].includes(page)) return draft(rest, undefined);
  const set = of("expansion");
  const format = of("format") || "PremierDraft";
  if (!/^[A-Za-z0-9]{2,10}$/.test(set) || !/^\w{2,40}$/.test(format)) return undefined;
  if (page === "deck_color_data") return { page: "colors", set, format };
  if (page === "card_data" && rest === "details" && /^\d{1,9}$/.test(of("card_id"))) return { page: "card", set, format, id: of("card_id") };
  return undefined;
}

/** Four decimals: more would only make the card heavier. */
const short = (n: number): number => Math.round(n * 1e4) / 1e4;
const rate = ([won, played]: Record2, enough: number): number | undefined => (played >= enough ? short(won / played) : undefined);
const count = (n: number): string => n.toLocaleString("en-US");

/** `made` for each group of players that played this format: the traditional ones keep no rank. */
function byRank<T>(file: SetFile, made: (rank: Rank) => T): { all: T } & Partial<Record<Rank, T>> {
  const ranks = RANKS.filter((rank) => rank === "all" || Object.keys(file.colors[rank]).length > 0);
  return Object.fromEntries(ranks.map((rank) => [rank, made(rank)])) as { all: T };
}

/** The numbers of a card of the cost `mana` in its set. */
export const statsOf = (file: SetFile, card: CardOfFile, mana: string): Pick<CardStats, "set" | "format" | "to" | "ranks"> => ({ set: file.set, format: file.format, to: file.to, ranks: byRank(file, (rank) => numbersIn(file, card, mana, rank)) });

function numbersIn(file: SetFile, of: CardOfFile, mana: string, rank: Rank): CardNumbers {
  const card = of[rank];
  const enough = ENOUGH[rank];
  const gih = rate(card.gih, enough);
  const gns = rate(card.gns, enough);
  const numbers = { gih, oh: rate(card.oh, enough), gp: rate(card.gp, enough), iwd: gih !== undefined && gns !== undefined ? short(gih - gns) : undefined, ata: card.ata ?? undefined, alsa: card.alsa ?? undefined };
  const all = Object.values(file.cards).flatMap((c) => rate(c[rank].gih, enough) ?? []);
  let among: Pick<CardNumbers, "place" | "of" | "shape" | "column"> = {};
  if (gih !== undefined) {
    const low = Math.min(...all);
    const step = (Math.max(...all) - low) / COLUMNS || 1;
    const columnOf = (r: number) => Math.min(COLUMNS - 1, Math.floor((r - low) / step));
    const shape = Array.from({ length: COLUMNS }, () => 0);
    for (const r of all) shape[columnOf(r)]! += 1;
    among = { place: all.filter((r) => r > gih).length + 1, of: all.length, shape, column: columnOf(gih) };
  }
  const pairs = Object.entries(card.by)
    .filter(([, r]) => r[1] >= ENOUGH_IN_PAIR)
    .sort(([, a], [, b]) => b[1] - a[1])
    .map(([colors, r]) => {
      const splash = lackedOf(mana, colors);
      return { colors, rate: short(r[0] / r[1]), note: count(r[1]), ...(splash ? { splash } : {}) };
    });
  return { draws: card.gih[1], ...Object.fromEntries(Object.entries(numbers).filter(([, n]) => n !== undefined)), ...among, pairs };
}

/** The win rate of the ten colour pairs, and of any other colours that many decks play, the best first. */
export const colorsOf = (file: SetFile): ColorStats => ({ set: file.set, format: file.format, to: file.to, ranks: byRank(file, (rank) => colorsIn(file, rank)) });

function colorsIn(file: SetFile, rank: Rank): ColorNumbers {
  const all = Object.entries(file.colors[rank]);
  const games = all.reduce((sum, [, r]) => sum + r[1], 0);
  const others = all.filter(([colors, r]) => colors.length !== 2 && r[1] / games >= COMMON).sort(([, a], [, b]) => b[1] - a[1]);
  const rows = [...all.filter(([colors, r]) => colors.length === 2 && r[1] > 0), ...others.slice(0, OTHERS)]
    .map(([colors, r]) => ({ colors, rate: short(r[0] / r[1]), note: `${Math.round((r[1] / games) * 100)}% of decks` }))
    .sort((a, b) => b.rate - a.rate);
  return { average: short(all.reduce((sum, [, r]) => sum + r[0], 0) / games), games, rows };
}

type CardAnswer = { name: string; mana_cost: string; types: string[]; image_url?: string };

/** A card of 17Lands' answers: the front's cost alone for a card of two halves. */
const namedOf = (c: CardAnswer | undefined): Named => ({
  n: c?.name ?? "Unknown card",
  m: (c?.mana_cost ?? "").split(" // ")[0]!,
  ...(c?.types.some((t) => /\bLand\b/.test(t)) ? { land: true as const } : {}),
});

export type DeckAnswer = {
  cards: Record<string, CardAnswer>;
  decks: { groups: { name: string; cards: number[] }[]; colors?: string }[];
  most_common_deck_index: number | null;
  first_pick_time?: string | null;
  expansion: string;
  format: string;
  wins: number;
  losses: number;
};

/** The address of a card's small picture, 146 pixels wide and about 9 KB: 17Lands names a picture by its ID on Scryfall. */
function thumbOf(card: CardAnswer | undefined): string | undefined {
  const id = /\/front\/(\w)\/(\w)\/([0-9a-f-]{36})\./.exec(card?.image_url ?? "");
  return id ? `https://cards.scryfall.io/thumb/front/${id[1]}/${id[2]}/${id[3]}.webp` : undefined;
}

/** The cards of `ids`, each once by its name with its count, by cost: a deck holds one basic land in several printings. */
function countedOf(answer: DeckAnswer, ids: number[]): { card: Counted; thumb?: string }[] {
  const found = new Map<string, { card: Counted; thumb?: string }>();
  for (const id of ids) {
    const named = namedOf(answer.cards[id]);
    const seen = found.get(named.n);
    if (seen) seen.card.count += 1;
    else found.set(named.n, { card: { ...named, count: 1 }, thumb: thumbOf(answer.cards[id]) });
  }
  return [...found.values()].sort((a, b) => byCost(a.card, b.card));
}

/**
 * The deck of the link, or else the one that was played most, with its sideboard, and the addresses of the pictures of its main
 * cards. The player's name and rank stay out of it, as the link does not say that it shows them.
 */
export function deckOf(answer: DeckAnswer, at?: number): { deck: Deck; thumbs: (string | undefined)[] } | undefined {
  const played = answer.decks[at ?? answer.most_common_deck_index ?? 0] ?? answer.decks[0];
  const main = countedOf(answer, played?.groups[0]?.cards ?? []);
  if (!played || main.length === 0) return undefined;
  const deck = {
    set: answer.expansion,
    format: answer.format,
    won: answer.wins,
    lost: answer.losses,
    colors: played.colors ?? "",
    ...(answer.first_pick_time ? { day: answer.first_pick_time.slice(0, 10) } : {}),
    cards: main.map((c) => c.card),
    side: countedOf(answer, played.groups.slice(1).flatMap((g) => g.cards)).map((c) => c.card),
  };
  return { deck, thumbs: main.map((c) => c.thumb) };
}

export type PicksAnswer = { expansion: string; picks: { pack_number: number; pick_number: number; pick: CardAnswer; picks?: CardAnswer[]; available: CardAnswer[] }[] };

/** The pick of the link, whose packs and picks count from 1, and the addresses of the pictures of the pack's cards. */
export function pickOf(answer: PicksAnswer, pack: number, pick: number): { seen: PickSeen; thumbs: (string | undefined)[] } | undefined {
  const at = answer.picks.findIndex((p) => p.pack_number === pack - 1 && p.pick_number === pick - 1);
  const here = answer.picks[at];
  if (!here) return undefined;
  const taken = (p: PicksAnswer["picks"][number]) => p.picks ?? [p.pick];
  const cards = here.available.map((c) => ({ card: namedOf(c), thumb: thumbOf(c) })).sort((a, b) => byCost(a.card, b.card));
  const order = cards.map((c) => c.card);
  const took = taken(here).flatMap((t) => {
    const place = order.findIndex((c) => c.n === t.name);
    return place < 0 ? [] : [place];
  });
  return {
    seen: { set: answer.expansion, pack, pick, seen: order, took, before: answer.picks.slice(0, at).flatMap(taken).map(namedOf).sort(byCost) },
    thumbs: cards.map((c) => c.thumb),
  };
}

/** How many pictures are asked for at once: Scryfall's host drops connections when a card opens one for each. */
const AT_ONCE = 6;
/** How long one try for a picture lasts, and how many it gets. */
const TRY = 1500;
const TRIES = 3;

async function pictureOf(address: string | undefined, late: AbortSignal): Promise<Uint8Array | undefined> {
  for (let n = 0; address && n < TRIES && !late.aborted; n += 1) {
    try {
      const answer = await fetch(address, { signal: AbortSignal.any([late, AbortSignal.timeout(TRY)]) });
      const bytes = answer.ok ? new Uint8Array(await answer.arrayBuffer()) : undefined;
      if (bytes) return bytes.length <= MOST_PICTURE && isWebp(bytes) ? bytes : undefined;
      // The host has no such picture: another try would not either.
      if (answer.status === 404) return undefined;
    } catch {}
  }
  return undefined;
}

/** The pictures at `addresses`, in their order, a few at a time. */
async function picturesOf(addresses: (string | undefined)[], late: AbortSignal): Promise<(Uint8Array | undefined)[]> {
  const found: (Uint8Array | undefined)[] = addresses.map(() => undefined);
  let next = 0;
  const worker = async () => {
    while (next < addresses.length) {
      const at = next++;
      found[at] = await pictureOf(addresses[at], late);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return found;
}

async function jsonOf<T>(address: string, late: AbortSignal): Promise<T | undefined> {
  try {
    const answer = await fetch(address, { headers: { Accept: "application/json" }, signal: late });
    return answer.ok ? ((await answer.json()) as T) : undefined;
  } catch {
    return undefined;
  }
}

type Face = { name?: string; mana_cost?: string; type_line?: string; oracle_text?: string; power?: string; toughness?: string; loyalty?: string; image_uris?: { grid?: string } };
type ScryfallCard = Face & { card_faces?: Face[] };

export type Found =
  | { page: "card"; props: CardStats; pictures: string[] }
  | { page: "colors"; props: ColorStats; pictures: string[] }
  | { page: "deck"; props: Deck; pictures: string[] }
  | { page: "pick"; props: PickSeen; pictures: string[] };

/** The card of the page at `url`, or none when the page has none, or its numbers do not come. */
export async function fetchPage(url: string): Promise<Found | undefined> {
  const wanted = wantedOf(url);
  if (!wanted) return undefined;
  const late = AbortSignal.timeout(ANSWER_BY);
  const tooLate = AbortSignal.timeout(PICTURES_BY);
  /** Gives each of `cards` the place of its picture, and the files that hold the pictures; `first` of them leads, as a member who did not agree to the component sees it alone. */
  const placed = async (cards: Named[], thumbs: (string | undefined)[], first = 0): Promise<string[]> => {
    const order = cards.map((_, i) => i).sort((a, b) => Number(b === first) - Number(a === first));
    const { files, places } = packed(await picturesOf(order.map((i) => thumbs[i]), tooLate));
    for (const [n, i] of order.entries()) if (places[n]) cards[i]!.at = places[n];
    return files;
  };
  if (wanted.page === "deck") {
    const answer = await jsonOf<DeckAnswer>(`https://www.17lands.com/data/event_preview?draft_id=${wanted.id}`, late);
    const found = answer?.cards && answer.decks ? deckOf(answer, wanted.deck) : undefined;
    return found ? { page: "deck", props: found.deck, pictures: await placed(found.deck.cards, found.thumbs) } : undefined;
  }
  if (wanted.page === "pick") {
    const answer = await jsonOf<PicksAnswer>(`https://www.17lands.com/data/draft?draft_id=${wanted.id}`, late);
    const found = answer?.picks ? pickOf(answer, wanted.pack, wanted.pick) : undefined;
    return found ? { page: "pick", props: found.seen, pictures: await placed(found.seen.seen, found.thumbs, found.seen.took[0]) } : undefined;
  }
  const file = jsonOf<SetFile>(`${DATA}/${wanted.set.toUpperCase()}.${wanted.format}.json`, late);
  if (wanted.page === "colors") {
    const set = await file;
    return set ? { page: "colors", props: colorsOf(set), pictures: [] } : undefined;
  }
  const [set, card] = await Promise.all([file, jsonOf<ScryfallCard>(`https://api.scryfall.com/cards/arena/${wanted.id}`, late)]);
  const face = card?.card_faces?.[0];
  const of = <K extends keyof Face>(key: K): Face[K] => card?.[key] ?? face?.[key];
  const names = [card?.name, face?.name];
  // Another printing of the card has a number of its own on Arena: its name finds it.
  const stats = set?.cards[wanted.id] ?? (card ? Object.values(set?.cards ?? {}).find((c) => names.includes(c.n)) : undefined);
  if (!set || !stats) return undefined;
  const power = of("power");
  const pt = power !== undefined && of("toughness") !== undefined ? `${power}/${of("toughness")}` : of("loyalty");
  const picture = of("image_uris")?.grid;
  const text = (of("oracle_text") ?? "").split("\n").map((line) => line.replace(/\s*\([^)]*\)/g, "").trim()).filter((line) => line !== "").join("\n");
  const props: CardStats = { name: face?.name ?? stats.n, mana: of("mana_cost") ?? "", type: of("type_line") ?? "", text, ...(pt ? { pt } : {}), ...statsOf(set, stats, of("mana_cost") ?? "") };
  const bytes = await pictureOf(picture, tooLate);
  return { page: "card", props, pictures: bytes ? [`data:image/webp;base64,${base64Of(bytes)}`] : [] };
}
