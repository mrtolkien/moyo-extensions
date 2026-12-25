// OGS's list of games (`main.tsx`), on a stand-in host and network: what it kept shows at once, online-go.com out of reach
// keeps it in view, a press opens a game's pane, and with no player number it says how to give one. Run here after
// `just extension-kit extensions/ogs`: `nsh test main.test.tsx`.
import { expect, open, test } from "nsh/test";
import { game, host, keysOf } from "./host.fixture";
import { tilesOf } from "./main";

const hundred = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`games/${93251400 - i}`, game(i)]));

test("the_list_opens_from_what_it_kept_before_the_site_answers", async () => {
  // A site that does not answer: the 100 games are drawn from the records while their fetch is still on its way.
  // No clock: `open` returns once the list is drawn, so a time taken after it measures only how busy the machine is.
  const network = { "GET https://online-go.com/*": () => ({ delay: 60_000, body: "" }) };
  const app = await open("./main.tsx", { width: 400, height: 900, host: host({ records: hundred }), network });
  expect(app.shows("text:Your games · 100")).toBe(true);
  expect(app.shows("text:Updating…")).toBe(true);
  // The newest first.
  const rows = app.texts().filter((t) => t.includes(" · 12k"));
  expect(rows[0]).toContain("Leetcat");
});

test("out_of_reach_keeps_the_games", async () => {
  const app = await open("./main.tsx", { width: 400, height: 900, host: host({ records: hundred }), network: {} });
  await app.waitFor("text:online-go.com is out of reach from here");
  expect(app.shows("text:Your games · 100")).toBe(true);
});

test("with_no_player_the_pane_asks_who_and_keeps_the_answer", async () => {
  const row = { id: 8, width: 9, black: 64, outcome: "Resignation", black_lost: false, white_lost: true, ended: "2026-01-01T00:00:00Z", players: { black: { username: "Kumo" }, white: { username: "Leetcat" } } };
  const network = {
    "GET https://online-go.com/api/v1/players/?username=Kumo": { status: 200, body: { results: [{ id: 64, username: "Kumo" }] } },
    "GET https://online-go.com/api/v1/players/?username=Nobody": { status: 200, body: { results: [] } },
    "GET https://online-go.com/api/v1/players/64/games/*": { status: 200, body: { results: [row] } },
  };
  const h = host({ player: "" });
  const app = await open("./main.tsx", { width: 400, height: 900, host: h, network });
  await app.waitFor("text:Your games of Go");
  // A name that the site does not know says so, and asks again.
  await app.type("label:Your name on online-go.com", "Nobody");
  await app.press("text:Show my games");
  await app.waitFor("text:/knows no player named “Nobody”/");
  // A new pane, as after the person closed it: the name that the site knows gives the games.
  const again = await open("./main.tsx", { width: 400, height: 900, host: h, network });
  await again.waitFor("text:Your games of Go");
  await again.type("label:Your name on online-go.com", "Kumo");
  await again.press("text:Show my games");
  await again.waitFor("text:Your games · 1");
  expect(h.records.get("me/player")).toEqual({ id: 64, name: "Kumo" });
  // A change of player asks again, and the number of Moyo's settings does not bring the old one back.
  await again.press("text:Not Kumo? Change player");
  await again.waitFor("text:Your games of Go");
  expect(h.records.get("me/player")).toEqual({ id: 0, name: "" });
});

test("a_press_on_a_game_asks_for_its_pane", async () => {
  const h = host({ records: hundred });
  const app = await open("./main.tsx", { width: 400, height: 900, host: h, network: {} });
  await app.waitFor("text:Your games · 100");
  await app.press("label:Against Leetcat, Won by 36.5 points");
  await app.waitUntil(() => app.host.calls().some((c) => c.name === "ext.pane"));
  const asked = JSON.parse(String(app.host.calls().find((c) => c.name === "ext.pane")!.data));
  expect(asked).toEqual({ view: "game", props: { game: 93251400 }, title: "Against Leetcat" });
});

test("a_game_never_opened_shows_its_size_not_an_empty_board", async () => {
  const app = await open("./main.tsx", { width: 400, height: 900, host: host({ records: hundred }), network: {} });
  await app.waitFor("text:Your games · 100");
  expect(app.shows("label:The board of the game against Leetcat")).toBe(false);
  expect(app.texts()).toContain("9×9");
});

test("a_new_player_number_lets_the_old_players_games_go", async () => {
  // Player 1's game is kept; the person now gives player 2, whose one game is older.
  const old = { ...game(0), id: 7, player: 1, ended: Date.now() };
  const row = { id: 8, width: 9, black: 2, outcome: "Resignation", black_lost: false, white_lost: true, ended: "2026-01-01T00:00:00Z", players: { black: { username: "B" }, white: { username: "C" } } };
  const h = host({ records: { "games/7": old }, player: "2" });
  const app = await open("./main.tsx", { width: 400, height: 900, host: h, network: { "GET https://online-go.com/*": { status: 200, body: { results: [row] } } } });
  await app.waitFor("text:Your games · 1");
  expect([...h.records.keys()]).toEqual(["games/8"]);
});

test("a_fetch_keeps_the_moves_that_a_game_pane_kept_since", async () => {
  // The list read the game without moves; its pane fetched them since; a fetch of the list keeps them.
  const row = { id: 1, width: 9, black: 1469840, outcome: "Resignation", black_lost: false, white_lost: true, ended: "2026-12-11T01:16:03Z", players: { black: { username: "A" }, white: { username: "B" } } };
  let answer = 0;
  const h = host({ records: { "games/1": { ...game(0), id: 1, player: 1469840 } } });
  const network = { "GET https://online-go.com/*": () => (answer++ === 0 ? { error: "unreachable" } : { status: 200, body: { results: [row] } }) };
  const app = await open("./main.tsx", { width: 400, height: 900, host: h, network });
  await app.waitFor("text:Your games · 1");
  h.records.set("games/1", { ...(h.records.get("games/1") as object), moves: "eeff" });
  await app.press("label:Fetch again");
  await app.waitFor("text:Updated just now");
  expect((h.records.get("games/1") as { moves?: string }).moves).toBe("eeff");
});

test("a_fetch_keeps_the_newest_games_with_their_moves", async () => {
  const row = (id: number, ended: string) => ({
    id,
    width: 9,
    black: 1469840,
    outcome: "Resignation",
    black_lost: false,
    white_lost: true,
    ended,
    players: { black: { username: "トルキ", ranking: 18.77 }, white: { username: "Leetcat", ranking: 18.2 } },
  });
  const network = { "GET https://online-go.com/*": { status: 200, body: { results: [row(1, "2026-12-11T01:16:03Z"), row(2, "2026-12-10T01:16:03Z")] } } };
  const h = host();
  const app = await open("./main.tsx", { width: 400, height: 900, host: h, network });
  await app.waitFor("text:Your games · 2");
  expect(app.texts().some((t) => t.startsWith("Won by resignation"))).toBe(true);
  expect([...h.records.keys()].sort()).toEqual(["games/1", "games/2"]);
});

test("the_boards_of_the_newest_games_come_behind_the_list", async () => {
  // The list's fetch gives two games with no moves; each game's own fetch then gives its moves, and its final board shows.
  const row = (id: number, ended: string) => ({ id, width: 9, black: 1469840, outcome: "Resignation", black_lost: false, white_lost: true, ended, players: { black: { username: "A" }, white: { username: id === 1 ? "Leetcat" : "Kumo" } } });
  const network = {
    "GET https://online-go.com/api/v1/players/*": { status: 200, body: { results: [row(1, "2026-12-11T01:16:03Z"), row(2, "2026-12-10T01:16:03Z")] } },
    "GET https://online-go.com/api/v1/games/*": { status: 200, body: { gamedata: { moves: [[4, 4, 100], [2, 2, 100]] } } },
  };
  const h = host();
  const app = await open("./main.tsx", { width: 400, height: 900, host: h, network });
  await app.waitFor("label:The board of the game against Leetcat");
  await app.waitFor("label:The board of the game against Kumo");
  expect((h.records.get("games/1") as { moves?: string }).moves).toBe("eecc");
  expect(app.texts()).not.toContain("9×9");
});

test("a_sidebar_holds_two_boards_a_row_and_a_narrow_one_holds_one", () => {
  expect(tilesOf(320)).toEqual({ across: 2, side: 140 });
  expect(tilesOf(240).across).toBe(1);
  expect(tilesOf(560).across).toBe(4);
});

test("a_link_to_a_game_becomes_its_board", async () => {
  // Moyo runs the file hidden for a link that the person types (`@link`): the card is the game's final board, whoever played it.
  const linked: { url: string; card: Record<string, unknown> | null }[] = [];
  const h = host();
  const network = {
    "GET https://online-go.com/api/v1/games/93251400": {
      status: 200,
      body: { width: 9, outcome: "36.5 points", black_lost: false, white_lost: true, ended: "2026-12-11T01:16:03Z", players: { black: { username: "Kumo" }, white: { username: "Leetcat" } }, gamedata: { moves: [[4, 4, 100], [2, 2, 100], [6, 6, 100]] } },
    },
  };
  const app = await open("./main.tsx", {
    width: 400,
    height: 300,
    host: { ...h, params: { view: "@link", link: { url: "https://online-go.com/game/93251400" } }, handlers: { ...h.handlers, "ext.linked": (data: unknown) => (linked.push(JSON.parse(String(data))), "null") } },
    network,
  });
  await app.waitUntil(() => linked.length === 1);
  const card = linked[0]!.card as { title: string; text: string; component: string; fullWidth: boolean; ratio: number; props: { size: number; moves: string; move: number } };
  expect([card.title, card.text, card.component, card.fullWidth, card.ratio]).toEqual(["Kumo against Leetcat", "Black won by 36.5 points", "board", true, 0.9]);
  expect(card.props).toEqual({ size: 9, moves: "eeccgg", move: 3 });
});

test("down_marks_the_newest_game_and_return_opens_the_marked_one", async () => {
  const app = await open("./main.tsx", { width: 400, height: 900, host: host({ records: hundred }), network: {} });
  await app.waitFor("text:Your games · 100");
  expect(keysOf(app.host.calls())).toEqual({ up: "pick", down: "pick", enter: "open" });
  const marked = (name: string) => !!app.accessibility(`label:${name}, Won by 36.5 points`)?.selected;
  await app.host.send("key", { key: "down" });
  await app.waitUntil(() => marked("Against Leetcat"));
  await app.host.send("key", { key: "down" });
  await app.waitUntil(() => marked("Against Player 1"));
  await app.host.send("key", { key: "enter" });
  await app.waitUntil(() => app.host.calls().some((c) => c.name === "ext.pane"));
  expect(JSON.parse(String(app.host.calls().find((c) => c.name === "ext.pane")!.data)).props).toEqual({ game: 93251399 });
});
