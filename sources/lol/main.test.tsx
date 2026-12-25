// The list of matches, the look-up, the tier list, a match's pane and the links (`main.tsx`, `game.tsx`), on a stand-in host and
// network (`site.fixture.ts`): what was kept shows at once, OP.GG out of reach keeps it in view, with no player the pane asks for a
// Riot ID, and a link becomes a card. Run here after `just extension-kit` on this folder: `nsh test main.test.tsx`.
import { expect, open, test } from "nsh/test";
import { game, host, kept, last, ME } from "./host.fixture";
import { measured } from "./facts";
import { matchOf } from "./opgg";
import { MATCH, network } from "./site.fixture";

const pane = (h: ReturnType<typeof host>, net: object = {}) => open("./main.tsx", { width: 320, height: 900, host: h, network: net as never });
const twenty = kept(...Array.from({ length: 20 }, (_, i) => game(i)));

test("the_matches_that_were_kept_show_at_once_with_no_network", async () => {
  const app = await pane(host({ records: twenty }));
  await app.waitFor("text:7/0/3");
  await app.waitFor("text:Gold 2 · 40 LP");
  await app.waitFor("text:1 won");
  await app.waitFor("text:19 lost");
});

test("out_of_reach_keeps_the_matches_and_says_so_above_them", async () => {
  const app = await pane(host({ records: twenty }));
  const note = "text:OP.GG is out of reach from here. These matches are from 2 hours ago.";
  await app.waitFor(note);
  expect(app.shows("text:7/0/3")).toBe(true);
  expect(app.layout(note)!.y).toBeLessThan(app.layout("text:7/0/3")!.y);
});

const ask = async (h: ReturnType<typeof host>, riotId: string, net: object = network) => {
  const app = await pane(h, net);
  await app.waitFor("text:Your matches");
  await app.type("label:Your Riot ID", riotId);
  await app.press("text:Show my matches");
  return app;
};

test("a_riot_id_alone_finds_the_server_and_shows_the_matches", async () => {
  const h = host();
  const app = await ask(h, "Tester#EUW");
  await app.waitFor("text:9/1/4");
  await app.waitFor("text:Gold 2 · 40 LP");
  expect(h.records.get("state/me")).toEqual(ME);
  // A change of player forgets this one and asks again.
  await app.press("text:Change player");
  await app.waitFor("text:Your matches");
  expect(h.records.has("state/me")).toBe(false);
  expect(h.records.has("state/latest")).toBe(false);
});

test("a_name_on_several_servers_asks_which_one", async () => {
  const h = host();
  const app = await ask(h, "Twice#EUW");
  await app.waitFor("text:This name plays on several servers. Which one is yours?");
  expect(app.shows("text:North America")).toBe(true);
  await app.press("text:Korea");
  await app.waitFor("text:Change player");
  expect((h.records.get("state/me") as { region: string }).region).toBe("KR");
});

test("a_wrong_riot_id_an_unknown_one_and_no_network_each_say_what_to_do", async () => {
  await (await ask(host(), "Tester")).waitFor("text:/A Riot ID has two parts/");
  await (await ask(host(), "Nobody#EUW")).waitFor("text:/knows no player named “Nobody#EUW”/");
  await (await ask(host(), "Tester#EUW", {})).waitFor("text:OP.GG is out of reach from here. Try again in a moment.");
});

test("a_player_with_no_match_is_told_how_to_get_them", async () => {
  await (await ask(host(), "Idle#EUW")).waitFor("text:OP.GG has no recent match of this player.");
});

test("a_press_on_a_match_opens_its_pane", async () => {
  const app = await pane(host({ records: twenty }));
  await app.waitFor("text:7/0/3");
  await app.press("text:7/0/3");
  expect(last(app.host.calls(), "ext.pane")).toMatchObject({ view: "game", props: { id: "game0=" } });
});

const opened = (records: Record<string, unknown>, net: object) => {
  const h = host({ records, chat: "Ben" });
  return open("./game.tsx", { width: 400, height: 900, host: { ...h, params: { view: "game", props: { id: "game0=", created: "2026-12-23T18:40:31+09:00", at: 1798018831000 } } }, network: net as never });
};

test("a_match_shows_its_players_and_goes_in_the_chat_as_a_card", async () => {
  const app = await opened(kept(game()), network);
  await app.waitFor("text:Rival");
  expect(app.shows("text:9/1/4")).toBe(true);
  await app.press("text:Share with Ben");
  await app.waitUntil(() => last(app.host.calls(), "ext.card") !== undefined);
  expect(last(app.host.calls(), "ext.card")).toMatchObject({ title: "Victory · Ahri 9/1/4", component: "match", links: [{ url: MATCH }] });
  // The small button beside it asks which chat.
  expect(app.shows("text:Another chat")).toBe(false);
  await app.press("label:Share in another chat");
  await app.waitUntil(() => (last(app.host.calls(), "ext.card") as { pick?: boolean }).pick === true);
});

test("the_players_of_one_lane_face_each_other_once_all_roles_are_known", () => {
  const roles = ["SUPPORT", "MID", "TOP", "ADC", "JUNGLE"];
  const side = (key: string, count: number) => ({ key, game_stat: { is_win: key === "BLUE" }, participants: roles.slice(0, count).map((position) => ({ champion_name: `${key} ${position}`, position, items: [], stats: {}, summoner: { game_name: `${key} ${position}`, tagline: "EUW" } })) });
  const of = (count: number) => matchOf({ id: "a", created_at: "2026-12-23T18:40:31+09:00", game_type: "SOLORANKED", game_length_second: 1800, average_tier_info: null, teams: [side("BLUE", 5), side("RED", count)] } as never, { name: "BLUE MID", tag: "EUW" });
  expect(measured(of(5))!.rival!.champion).toBe("RED MID");
  // A player whose role is missing would shift the lanes: the average stands in.
  expect(measured(of(4))!.rival).toBeUndefined();
});

test("a_match_out_of_reach_says_so", async () => {
  await (await opened(kept(game()), {})).waitFor("text:The match did not come");
});

test("a_champion_and_an_item_are_found_by_a_part_of_their_name", async () => {
  const app = await pane(host({ records: kept(game()), chat: "Ben" }), network);
  await app.press("text:Look up");
  await app.type("label:A champion or an item", "tri");
  await app.waitFor("text:3333 gold");
  await app.press("text:Trinity Force");
  await app.waitUntil(() => last(app.host.calls(), "ext.card") !== undefined);
  expect(last(app.host.calls(), "ext.card")).toMatchObject({ title: "Trinity Force", component: "item" });
});

test("a_tier_list_is_shared_as_it_was_chosen", async () => {
  const app = await pane(host({ records: kept(game()), chat: "Ben" }), network);
  await app.press("text:Tier list");
  // The champions show before anything is shared.
  await app.waitFor("text:53.6%");
  expect(app.shows("text:Jinx")).toBe(true);
  await app.press("text:All");
  await app.waitFor("text:Bot");
  await app.press("label:Choose the rank and the period");
  await app.press("text:Diamond+");
  await app.waitFor("text:Diamond+ · This patch");
  await app.press("text:Share with Ben");
  await app.waitUntil(() => last(app.host.calls(), "ext.card") !== undefined);
  expect(last(app.host.calls(), "ext.card")).toMatchObject({ title: "All roles · Diamond+", component: "tiers", links: [{ url: "https://lolalytics.com/lol/tierlist/?tier=diamond_plus" }] });
  await app.press("label:Share in another chat");
  await app.waitUntil(() => (last(app.host.calls(), "ext.card") as { pick?: boolean }).pick === true);
});

test("a_tier_list_out_of_reach_says_so_and_asks_again", async () => {
  const app = await pane(host({ records: kept(game()) }));
  await app.press("text:Tier list");
  await app.waitFor("text:Lolalytics is out of reach from here.");
  expect(app.shows("text:Try again")).toBe(true);
});

/** What Moyo gets for a link that the person types: it runs the file hidden (`@link`). */
async function linked(url: string) {
  const answers: { card: Record<string, unknown> | null }[] = [];
  const h = host();
  const app = await open("./main.tsx", {
    width: 400,
    height: 300,
    host: { ...h, params: { view: "@link", link: { url } }, handlers: { ...h.handlers, "ext.linked": (data: unknown) => (answers.push(JSON.parse(String(data))), "null") } },
    network: network as never,
  });
  await app.waitUntil(() => answers.length === 1);
  return answers[0]!.card ?? undefined;
}

test("a_link_to_a_match_becomes_its_card", async () => {
  expect(await linked(MATCH)).toMatchObject({ title: "Victory · Ahri 9/1/4", component: "match", fullWidth: true, props: { queue: "Ranked Solo", seconds: 1800 } });
});

test("a_typed_link_is_not_repeated_by_its_card", async () => {
  // Moyo adds the typed link itself, so a card of the same site brings none.
  for (const url of [MATCH, MATCH.replace("op.gg", "www.op.gg"), "https://wiki.leagueoflegends.com/en-us/Ahri", "https://wiki.leagueoflegends.com/en-us/Trinity_Force", "https://lolalytics.com/lol/tierlist/?tier=diamond_plus"])
    expect((await linked(url))!.links).toEqual([]);
  // A champion of another site keeps its page on the wiki.
  expect((await linked("https://op.gg/lol/champions/ahri/build/mid"))!.links).toMatchObject([{ text: "Wiki" }]);
});

test("a_link_to_an_item_becomes_its_card_with_the_wikis_numbers", async () => {
  const card = await linked("https://wiki.leagueoflegends.com/en-us/Trinity_Force");
  expect(card).toMatchObject({ title: "Trinity Force", component: "item" });
  expect(card!.props).toEqual({
    name: "Trinity Force",
    cost: 3333,
    combine: 133,
    sell: 2333,
    stats: ["+36 attack damage", "+15 ability haste"],
    effects: [{ name: "Spellblade", text: "Your next attack deals 200% base AD bonus damage." }],
    recipe: ["Sheen"],
  });
});

test("a_link_to_a_champion_becomes_its_card_even_when_opgg_does_not_answer_for_it", async () => {
  const props = (await linked("https://wiki.leagueoflegends.com/en-us/Ahri"))!.props as { abilities: object[]; stats: object[]; build?: object };
  expect(props.abilities).toEqual([
    { key: "P", name: "Essence Theft", text: "Innate: Ahri heals herself.", levels: [] },
    { key: "Q", name: "Orb of Deception", text: "Press Q to send an orb.", levels: [{ name: "Damage", value: "40 / 65 (+ 50% AP)" }], cost: "55 mana" },
  ]);
  // The attack speed grows by a share of its own ratio, 0.625, and not of the base.
  expect(props.stats).toContainEqual({ name: "Attack speed", at1: 0.668, grows: 0.0138 });
  expect(props.build).toBeUndefined();
});

test("a_link_to_a_tier_list_becomes_its_card", async () => {
  expect(await linked("https://lolalytics.com/lol/tierlist/?tier=diamond_plus")).toMatchObject({
    title: "All roles · Diamond+",
    component: "tiers",
    props: { patch: "Patch 16.24", average: 52.2, rows: [{ champion: "Ahri", lane: "Mid", tier: "S+", win: 53.6, pick: 10.8, ban: 4 }, { champion: "Jinx", lane: "Bot", tier: "S" }] },
  });
});

test("a_page_of_the_wiki_that_is_no_item_and_no_champion_makes_no_card", async () => {
  expect(await linked("https://wiki.leagueoflegends.com/en-us/Mana")).toBeUndefined();
  expect(await linked("https://wiki.leagueoflegends.com/en-us/Special:Search")).toBeUndefined();
});
