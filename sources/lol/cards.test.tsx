// The four cards in their frames, as Moyo draws them in a chat: they fit the tallest card at a phone's width and at a computer's, and
// what they fold opens. Run here after `just extension-kit` on this folder: `nsh test cards.test.tsx`.
import { expect, open, test } from "nsh/test";
import type { Champion, Item, Match, Player, Tiers } from "./facts";
import { host, last } from "./host.fixture";

const WIDTHS = [378, 520];
const card = (view: string, width: number, props: object) => open(`./${view}.tsx`, { width, height: 480, host: { ...host(), params: { view, props, look: { component: true } } } });
type App = Awaited<ReturnType<typeof open>>;
/** The height that the card asked for last. */
const height = (app: App): number => (last(app.host.calls(), "ext.size") as { height: number }).height;

const player = (name: string, more: Partial<Player> = {}): Player => ({ name, champion: "Ahri", id: 103, kills: 10, deaths: 2, assists: 11, cs: 210, damage: 25_000, gold: 12_000, level: 16, items: [3078], ...more });
const five = (side: string) => Array.from({ length: 5 }, (_, i) => player(`${side} ${i + 1}`));
const team = (won: boolean, players: Player[]) => ({ won, kills: won ? 40 : 21, gold: 60_000, towers: 9, dragons: 3, barons: 1, players });
const match: Match = { queue: "Ranked Solo", seconds: 1800, at: Date.now(), rank: "Grandmaster", teams: [team(false, five("Red")), team(true, [player("Tester", { me: true, champion: "Jinx" }), ...five("Blue").slice(1)])] };

test("a_match_shows_its_player_then_all_ten_without_a_scroll", async () => {
  for (const width of WIDTHS) {
    const app = await card("match", width, match);
    await app.waitFor("text:Tester · Jinx");
    expect(app.shows("text:Ranked Solo · Grandmaster")).toBe(true);
    await app.press("text:Show the scoreboard");
    await app.waitFor("text:Red 5");
    expect(height(app)).toBeLessThanOrEqual(480);
    const row = app.layout("text:Red 5")!;
    expect(row.hidden).toBe(false);
    expect(row.y + row.height).toBeLessThanOrEqual(app.layout("text:Hide the scoreboard")!.y);
    // The team of the player comes first, though OP.GG gave it second.
    expect(app.layout("text:Blue 5")!.y).toBeLessThan(app.layout("text:Red 1")!.y);
  }
});

test("a_player_is_measured_against_their_lane_or_against_the_others", async () => {
  for (const width of WIDTHS) {
    const lane = await card("match", width, { ...match, lanes: true });
    await lane.waitFor("label:CS: 210 against 210");
    expect(lane.shows("text:Average of the others")).toBe(false);
    // With no roles, as in ARAM, the others' average stands in.
    const aram = await card("match", width, { ...match, queue: "ARAM" });
    await aram.waitFor("text:Average of the others");
    expect(aram.shows("text:kills joined")).toBe(true);
    expect(aram.shows("text:CS")).toBe(false);
  }
});

test("a_wide_scoreboard_puts_the_teams_side_by_side", async () => {
  const app = await card("match", 700, match);
  await app.press("text:Show the scoreboard");
  await app.waitFor("text:Red 5");
  expect(app.layout("text:Blue 5")!.y).toBe(app.layout("text:Red 5")!.y);
  expect(app.layout("text:Blue 5")!.x).toBeLessThan(app.layout("text:Red 5")!.x);
  expect(height(app)).toBeLessThanOrEqual(480);
});

test("a_match_shown_for_nobody_opens_on_its_scoreboard", async () => {
  const app = await card("match", 378, { ...match, teams: [team(true, five("Blue")), team(false, five("Red"))] });
  await app.waitFor("text:40 to 21 kills");
  expect(app.shows("text:Red 1")).toBe(true);
});

const long = "After using an ability, your next basic attack within 10 seconds deals bonus physical damage. ".repeat(6);
const item: Item = { name: "Trinity Force", cost: 3333, sell: 2333, combine: 133, stats: ["+36 attack damage", "+15 ability haste"], effects: [{ name: "Spellblade", text: "It deals 200% base AD." }], recipe: ["Sheen", "Phage"] };

test("a_short_item_shows_whole_and_a_long_one_folds", async () => {
  for (const width of WIDTHS) {
    const short = await card("item", width, item);
    await short.waitFor("text:+ 133 gold");
    expect(short.shows("text:Show more")).toBe(false);
    const app = await card("item", width, { ...item, effects: [{ name: "One", text: long }, { name: "Two", text: long }] });
    await app.waitFor("text:Show more");
    const before = height(app);
    await app.press("text:Show more");
    await app.waitFor("text:Show less");
    await app.waitUntil(() => height(app) > before);
    expect(height(app)).toBeLessThanOrEqual(480);
  }
});

const champion: Champion = {
  name: "Ahri",
  title: "the Nine-Tailed Fox",
  roles: ["Mage", "Assassin"],
  abilities: [
    { key: "P", name: "Essence Theft", text: "Ahri heals herself.", levels: [] },
    { key: "Q", name: "Orb of Deception", text: long, levels: [{ name: "Damage", value: "40 / 65 / 90" }], cooldown: "7", cost: "55 mana" },
  ],
  stats: [{ name: "Health", at1: 590, grows: 104 }, { name: "Attack range", at1: 550 }],
  build: { role: "Mid", win: 51.2, pick: 10.8, ban: 4, runes: ["Electrocute", "Sorcery"], skills: ["Q", "W", "E"], items: [3078], strong: ["Zed"], weak: ["Jinx"] },
};

test("a_champion_shows_an_ability_at_a_time_its_statistics_and_its_build", async () => {
  for (const width of WIDTHS) {
    const app = await card("champion", width, champion);
    await app.waitFor("text:Ahri heals herself.");
    await app.press("label:Q: Orb of Deception");
    // The numbers of an ability stand over its words, so that they show before the fold.
    await app.waitFor("text:40 / 65 / 90");
    expect(app.shows("text:Cooldown 7 s")).toBe(true);
    await app.press("text:Show more");
    await app.waitFor("text:Show less");
    expect(height(app)).toBeLessThanOrEqual(480);
    await app.press("text:Stats");
    // 590 and 17 levels of 104.
    await app.waitFor("text:2358");
    await app.press("text:Build");
    await app.waitFor("text:51%");
    await app.waitFor("text:Electrocute with Sorcery");
  }
});

test("the_painting_keeps_its_size_and_the_folded_card_its_height_on_every_tab", async () => {
  const painted = { view: "champion", props: { ...champion, painting: 0 }, pictures: ["data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA="], look: { component: true } };
  const app = await open("./champion.tsx", { width: 520, height: 480, host: { ...host(), params: painted } });
  await app.waitFor("text:Ahri heals herself.");
  const size = () => app.layout("id:painting")!;
  const [first, folded] = [size(), height(app)];
  const same = () => expect([size().width, size().height]).toEqual([first.width, first.height]);
  for (const press of ["text:Stats", "text:Build", "text:Abilities", "label:Q: Orb of Deception"]) {
    await app.press(press);
    same();
    expect(height(app)).toBe(folded);
  }
  await app.press("text:Show more");
  await app.waitUntil(() => height(app) > folded);
  same();
});

test("a_champion_that_only_one_site_answered_for_has_only_its_tabs", async () => {
  const { build: _, ...rest } = champion;
  const app = await card("champion", 378, rest);
  await app.waitFor("text:Stats");
  expect(app.shows("text:Build")).toBe(false);
});

const row = { champion: "Aurelion Sol", tier: "S+", win: 53.6, delta: 1.2, pick: 10.8, ban: 14.8, games: 146_000 };
const tiers: Tiers = { lane: "Mid", rank: "Diamond+", patch: "Patch 16.24", average: 52.2, rows: Array.from({ length: 10 }, () => row) };

test("a_tier_list_shows_ten_champions_whole_and_the_role_of_each_in_a_list_of_all", async () => {
  for (const width of WIDTHS) {
    const app = await card("tiers", width, tiers);
    await app.waitFor("text:14.8%");
    expect(height(app)).toBeLessThanOrEqual(480);
    const all = await card("tiers", width, { ...tiers, lane: "All roles", rows: tiers.rows.map((r) => ({ ...r, lane: "Support" })) });
    await all.waitFor("text:Support");
    // A phone has no room for the role and the bans.
    expect(all.shows("text:14.8%")).toBe(width === 520);
  }
});
