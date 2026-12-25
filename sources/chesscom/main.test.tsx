// The list of games (`main.tsx`), on a stand-in host and network (`site.fixture.ts`): what it kept shows at once, the site
// out of reach keeps it in view, a press opens a game's pane, with no player it asks who, and a link becomes a card. Run here
// after `just extension-kit` on this folder: `nsh test main.test.tsx`.
import { expect, open, test } from "nsh/test";
import { game, host, kept, keysOf, LETTERS } from "./host.fixture";
import { agoOf, shortAgoOf, tilesOf } from "./main";
import { SITE } from "./site";
import { network, nothing, OPENED } from "./site.fixture";

const hundred = kept(...Array.from({ length: 100 }, (_, i) => game(i)));
const list = (h: ReturnType<typeof host>, net: Record<string, unknown> = {}) => open("./main.tsx", { width: 400, height: 900, host: h, network: net as never });
const games = (h: ReturnType<typeof host>) => [...h.records.keys()].filter((k) => k.startsWith("games/")).sort();

test("the_list_opens_from_what_it_kept_before_the_site_answers", async () => {
  // A site that does not answer: the 100 games are drawn from the records while their fetch is still on its way.
  // No clock: `open` returns once the list is drawn, so a time taken after it measures only how busy the machine is.
  const app = await list(host({ records: hundred }), { ["GET https://*"]: () => ({ delay: 60_000, body: "" }) });
  expect(app.shows("text:Your games · 100")).toBe(true);
  expect(app.shows("text:Updating…")).toBe(true);
  // The newest first.
  expect(app.texts().find((t) => t === "Duke" || t.startsWith("Player"))).toBe("Duke");
});

test("out_of_reach_keeps_the_games", async () => {
  const app = await list(host({ records: hundred }));
  await app.waitFor(`text:${SITE.host} is out of reach from here`);
  expect(app.shows("text:Your games · 100")).toBe(true);
});

test("with_no_player_the_pane_asks_who_and_keeps_the_answer", async () => {
  const h = host();
  const app = await list(h, network);
  const field = `label:Your name on ${SITE.name}`;
  await app.waitFor("text:Your games of chess");
  // A name that the site does not know says so, and asks again.
  await app.type(field, "Nobody");
  await app.press("text:Show my games");
  await app.waitFor("text:/knows no player named “Nobody”/");
  // A new pane, as after the person closed it: the name that the site knows gives the games.
  const again = await list(h, network);
  await again.waitFor("text:Your games of chess");
  await again.type(field, "Morphy");
  await again.press("text:Show my games");
  await again.waitFor("text:Your games · 2");
  expect(h.records.get("me/player")).toEqual({ id: "morphy", name: "Morphy" });
  // A change of player asks again.
  await again.press("text:Not Morphy? Change player");
  await again.waitFor("text:Your games of chess");
  expect(h.records.has("me/player")).toBe(false);
});

test("a_name_asked_with_the_site_out_of_reach_says_so", async () => {
  const app = await list(host());
  await app.waitFor("text:Your games of chess");
  await app.type(`label:Your name on ${SITE.name}`, "Morphy");
  await app.press("text:Show my games");
  await app.waitFor(`text:${SITE.host} is out of reach from here. Try again in a moment.`);
});

test("a_fetch_keeps_the_finished_games_whose_rules_are_read", async () => {
  const h = host({ records: kept() });
  const app = await list(h, network);
  await app.waitFor("text:Your games · 2");
  expect(["1 won", "1 drawn", "0 lost"].every((t) => app.shows(`text:${t}`))).toBe(true);
  await app.waitFor("text:Won by checkmate");
  const won = h.records.get(`games/${OPENED.id}`) as Record<string, unknown>;
  const { ended, ...rest } = won;
  expect(typeof ended).toBe("number");
  const { ended: _, ...same } = game(0, { id: OPENED.id });
  expect(rest).toEqual(same);
});

test("a_player_with_no_finished_game_is_told_so", async () => {
  const app = await list(host({ records: kept() }), nothing);
  await app.waitFor(`text:Morphy has no finished game on ${SITE.name} yet. Each one shows here once it ends.`);
});

test("another_players_games_go_and_the_oldest_past_a_hundred_too", async () => {
  const h = host({ records: { ...hundred, "games/theirs": game(0, { id: "theirs", player: "duke" }) } });
  const app = await list(h, network);
  await app.waitFor("text:Updated just now");
  expect(games(h).length).toBe(100);
  expect(h.records.has("games/theirs")).toBe(false);
  expect([h.records.has(`games/${OPENED.id}`), h.records.has("games/game0099")]).toEqual([true, false]);
});

test("a_press_on_a_game_asks_for_its_pane", async () => {
  const app = await list(host({ records: hundred }));
  await app.waitFor("text:Your games · 100");
  await app.press("label:Against Duke, Won by checkmate");
  await app.waitUntil(() => app.host.calls().some((c) => c.name === "ext.pane"));
  expect(JSON.parse(String(app.host.calls().find((c) => c.name === "ext.pane")!.data))).toEqual({ view: "game", props: { game: "game0000" }, title: "Against Duke" });
});

test("down_marks_the_newest_game_and_return_opens_the_marked_one", async () => {
  const app = await list(host({ records: hundred }));
  await app.waitFor("text:Your games · 100");
  expect(keysOf(app.host.calls())).toEqual({ up: "pick", down: "pick", enter: "open" });
  const marked = (name: string) => !!app.accessibility(`label:${name}, Won by checkmate`)?.selected;
  await app.host.send("key", { key: "down" });
  await app.waitUntil(() => marked("Against Duke"));
  await app.host.send("key", { key: "down" });
  await app.waitUntil(() => marked("Against Player 1"));
  await app.host.send("key", { key: "enter" });
  await app.waitUntil(() => app.host.calls().some((c) => c.name === "ext.pane"));
  expect(JSON.parse(String(app.host.calls().find((c) => c.name === "ext.pane")!.data)).props).toEqual({ game: "game0001" });
});

test("a_sidebar_holds_two_boards_a_row_and_a_narrow_one_holds_one", () => {
  expect(tilesOf(320)).toEqual({ across: 2, side: 140 });
  expect(tilesOf(240).across).toBe(1);
  expect(tilesOf(560).across).toBe(3);
});

test("a_time_ago_is_said_in_a_few_words_and_shorter_on_a_board", () => {
  const minutes = (n: number) => [agoOf(0, n * 60_000), shortAgoOf(0, n * 60_000)];
  expect(minutes(0)).toEqual(["just now", "now"]);
  expect(minutes(1)).toEqual(["1 minute ago", "1min"]);
  expect(minutes(150)).toEqual(["3 hours ago", "3h"]);
  expect(minutes(60 * 24 * 5)).toEqual(["5 days ago", "5d"]);
  expect(minutes(60 * 24 * 90)).toEqual(["3 months ago", "3mo"]);
  expect(minutes(60 * 24 * 1000)).toEqual(["3 years ago", "3y"]);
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
  return answers[0]!.card;
}

test("a_link_to_a_game_becomes_its_board_at_the_move_and_the_side_that_it_names", async () => {
  const card = (await linked(OPENED.link)) as { title: string; text: string; component: string; fullWidth: boolean; ratio: number; link: object; props: object };
  expect([card.title, card.text, card.component, card.fullWidth, card.ratio]).toEqual(["Morphy against Duke", "White won by checkmate", "board", true, 0.9]);
  expect(card.link).toEqual({ text: `Open on ${SITE.name}`, url: OPENED.address });
  expect(card.props).toEqual({ trunk: LETTERS, move: 23, flipped: true });
});

test("a_link_to_no_game_or_to_other_rules_makes_no_card", async () => {
  for (const url of OPENED.none) expect((await linked(url)) ?? null).toBe(null);
});
