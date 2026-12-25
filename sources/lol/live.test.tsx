// On the real site, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
import { expect, open, test } from "nsh/test";
import { host } from "./host.fixture";
import type { Kept } from "./kept";
import { cardOf, draw, isPicture } from "./live.fixture";

/** Two who play for a living: the first one with recent matches is enough. */
const PLAYERS = [{ name: "Thebausffs", tag: "COOL", region: "EUW" }, { name: "Chovy", tag: "KR1", region: "KR" }];

test("a_player_has_matches_and_the_link_of_one_gives_its_card", async () => {
  for (const me of PLAYERS) {
    const h = host({ records: { "state/me": me } });
    const app = await open("./main.tsx", { width: 400, height: 900, host: h, network: "live" });
    await app.waitUntil(() => h.records.has("state/latest"), { timeout: 15_000 });
    const { profile, games } = h.records.get("state/latest") as Kept;
    expect([profile.name, profile.level! > 30]).toEqual([me.name, true]);
    const game = games[0];
    if (!game) continue;
    expect([game.champion !== "", game.seconds > 0, game.items.length > 0, game.queue !== ""]).toEqual([true, true, true, true]);
    const card = await cardOf(`https://www.op.gg/lol/summoners/${me.region.toLowerCase()}/${me.name}-${me.tag}/matches/${encodeURIComponent(game.id)}/${game.at}`);
    expect(card.component).toBe("match");
    await draw(card, `${me.name} · ${game.champion}`);
    return;
  }
  throw new Error("OP.GG has no recent match of either player: name others here, or OP.GG changed.");
});

test("an_item_of_the_wiki_gives_its_cost_and_its_effects", async () => {
  const card = await cardOf("https://wiki.leagueoflegends.com/en-us/Trinity_Force");
  const { cost, stats, effects, recipe } = card.props as { cost: number; stats: string[]; effects: { name: string }[]; recipe: string[] };
  expect([card.title, cost > 2000, stats.length > 2, effects.some((e) => e.name === "Spellblade"), recipe.includes("Sheen")]).toEqual(["Trinity Force", true, true, true, true]);
  expect(isPicture(card.pictures?.[0])).toBe(true);
  await draw(card, "Trinity Force");
});

test("a_champion_gives_its_abilities_and_its_build", async () => {
  const card = await cardOf("https://www.op.gg/lol/champions/ahri/build/mid");
  const { abilities, stats, build } = card.props as { abilities: { key: string; name: string }[]; stats: unknown[]; build: { role: string; win: number } };
  expect(abilities.map((a) => a.key)).toEqual(["P", "Q", "W", "E", "R"]);
  expect([abilities[1]!.name, stats.length > 5, build.role, build.win > 40 && build.win < 60]).toEqual(["Orb of Deception", true, "Mid", true]);
  expect(isPicture(card.pictures?.[0]) && isPicture(card.pictures?.[1])).toBe(true);
  await draw(card, "Ahri");
});

test("the_tier_list_gives_its_champions", async () => {
  const card = await cardOf("https://lolalytics.com/lol/tierlist/?tier=diamond_plus");
  const { rank, rows } = card.props as { rank: string; rows: { champion: string; tier: string; win: number; games: number }[] };
  expect([rank, rows.length]).toEqual(["Diamond+", 10]);
  for (const r of rows) expect([r.champion !== "", /^[SABCD][+-]?$/.test(r.tier), r.win > 40 && r.win < 65, r.games > 100]).toEqual([true, true, true, true]);
  await draw(card, rows[0]!.champion);
});
