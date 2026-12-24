// What the person studies of a game (`study.ts`, `game.tsx`): a mark at a move is kept and read back, a study past a record's
// 32 KB is cut into several and read back whole, and the board's share puts its card in the draft. Run here after
// `just extension-kit extensions/ogs`: `nsh test study.test.tsx`.
import { expect, open, test } from "nsh/test";
import { marked } from "./game";
import { PIECE, piecesOf } from "./study";
import { host } from "./host.fixture";

const F3 = { x: 5, y: 6 };

test("a_triangle_on_f3_at_move_30_is_kept_and_read_back", async () => {
  const marks = marked([], "triangle", F3);
  expect(marks).toEqual([{ x: 5, y: 6, kind: "triangle" }]);
  // The same mark again takes it off; another mark takes its place.
  expect(marked(marks, "triangle", F3)).toEqual([]);
  expect(marked(marks, "square", F3)).toEqual([{ x: 5, y: 6, kind: "square" }]);
  const study = { marks: { "30": marks }, notes: { "30": "Too slow" } };
  const app = await open("./study.fixture.tsx", { width: 300, height: 200, host: { ...host(), params: { study } } });
  await app.waitFor("text:whole in 1");
});

test("a_study_over_32_kb_is_cut_and_read_whole", async () => {
  const notes = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [String(i), "A long note on this move. ".repeat(40)]));
  const study = { marks: {}, notes };
  expect(JSON.stringify(study).length).toBeGreaterThan(32 * 1024);
  const app = await open("./study.fixture.tsx", { width: 300, height: 200, host: { ...host(), params: { study } } });
  await app.waitFor("text:whole in 3");
});

test("a_study_of_japanese_notes_is_cut_by_bytes_and_each_piece_fits_a_record", async () => {
  // 12,000 letters of 3 bytes each: 36 KB, over a record's 32 KB, in one piece if it were cut by letters.
  const notes = { "30": "棋".repeat(12_000) };
  const study = { marks: {}, notes };
  const bytes = (t: string) => new TextEncoder().encode(JSON.stringify(t)).length;
  for (const piece of piecesOf(JSON.stringify(study))) expect(bytes(piece)).toBeLessThanOrEqual(PIECE + 2);
  const app = await open("./study.fixture.tsx", { width: 300, height: 200, host: { ...host(), params: { study } } });
  await app.waitFor("text:whole in 2");
});

test("a_piece_never_cuts_a_letter_of_two_halves", () => {
  const text = "😀".repeat(10);
  // 4 bytes a letter: pieces of 10 bytes hold two letters each, never a half.
  const pieces = piecesOf(text, 10);
  expect(pieces).toEqual(Array.from({ length: 5 }, () => "😀😀"));
});

test("a_save_cut_short_leaves_the_study_before_it_whole", async () => {
  const study = { marks: { "30": [{ x: 5, y: 6, kind: "triangle" }] }, notes: { "30": "Too slow" } };
  const app = await open("./study.fixture.tsx", { width: 300, height: 200, host: { ...host(), params: { study, cut: true } } });
  await app.waitFor("text:whole in 1");
});

test("a_variation_kept_by_the_first_format_opens_from_the_move_it_leaves", async () => {
  const { game } = await import("./host.fixture");
  // A study of the first format, with its one variation of two moves from move 30 of an 86-move game.
  const h = host({ records: { "games/93251400": game(0, GAME), "study/93251400/head": { generation: 1, pieces: 1 }, "study/93251400/g1/0000": JSON.stringify({ marks: {}, notes: {}, branch: { at: 30, moves: "aaab" } }) } });
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...h, params: { view: "game", props: { game: 93251400 } } }, network: {} });
  await app.waitFor("text:Move 86 of 86");
  // At move 30, where the variation leaves the game, the pane offers it; inside, the line is 32 moves long.
  await app.press("label:The first move");
  for (let i = 0; i < 30; i++) await app.press("label:The move after");
  await app.waitFor("text:Move 30 of 86");
  await app.press("text:Variation 1, 2 moves");
  await app.waitFor("text:Move 31 of 32");
  await app.press("label:The move after");
  await app.waitFor("text:Move 32 of 32");
  // A step back from the variation's first move is the game's move 30 again.
  await app.press("label:The move before");
  await app.press("label:The move before");
  await app.waitFor("text:Move 30 of 86");
});

test("a_game_that_white_began_shares_its_first_colour_and_its_handicap", async () => {
  const { game } = await import("./host.fixture");
  const network = { "GET https://online-go.com/api/v1/games/93251400": { status: 200, body: { gamedata: { moves: [[4, 4, 1000]], initial_player: "white", initial_state: { black: "ccgg", white: "" } } } } };
  const h = host({ records: { "games/93251400": game(0) }, chat: "Lolly" });
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...h, params: { view: "game", props: { game: 93251400 } } }, network });
  await app.waitFor("text:Move 1 of 1");
  await app.press("text:Share move 1 with Lolly");
  await app.waitUntil(() => app.host.calls().some((c) => c.name === "ext.card"));
  const card = JSON.parse(String(app.host.calls().find((c) => c.name === "ext.card")!.data));
  expect([card.props.first, card.props.setup, card.props.moves]).toEqual(["w", { black: "ccgg" }, "ee"]);
  // The game's moves are kept with who began and the handicap.
  expect((h.records.get("games/93251400") as { first?: string }).first).toBe("w");
});

test("the_game_pane_offers_to_share_with_no_chat_in_use", async () => {
  const { game } = await import("./host.fixture");
  const h = host({ records: { "games/93251400": game(0, GAME) } });
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...h, params: { view: "game", props: { game: 93251400 } } }, network: {} });
  await app.waitFor("text:Move 86 of 86");
  // Moyo asks which chat when none is in use.
  expect(app.shows("text:Share move 86…")).toBe(true);
});

test("the_tool_pressed_is_the_one_lit", async () => {
  const { game } = await import("./host.fixture");
  const h = host({ records: { "games/93251400": game(0, GAME) } });
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...h, params: { view: "game", props: { game: 93251400 } } }, network: {} });
  await app.waitFor("text:Move 86 of 86");
  const lit = (name: string) => app.viewStyle(`label:${name}`)?.backgroundColor;
  const green = lit("Play stones");
  expect(lit("Triangle")).not.toBe(green);
  await app.press("label:Triangle");
  expect(lit("Triangle")).toBe(green);
  expect(lit("Play stones")).not.toBe(green);
});

const GAME = "eefffegegdefdedfgfgghfcecddddcbdccbfhgghbchhihfdedfcgcigifecddgbehegcgcfdhbgbhahfhfgadbichbeaeafacdbcbebhbhchdhaiccabaabhedafafbhigiigficieiaibbaabiiidiaiibaghcdgidieictttt";

test("share_puts_the_board_card_with_its_still_and_props_in_the_draft", async () => {
  const { game } = await import("./host.fixture");
  const h = host({ records: { "games/93251400": game(0, GAME) }, chat: "Lolly" });
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...h, params: { view: "game", props: { game: 93251400 } } }, network: {} });
  await app.waitFor("text:Move 86 of 86");
  await app.press("text:Share move 86 with Lolly");
  await app.waitUntil(() => app.host.calls().some((c) => c.name === "ext.card"));
  const card = JSON.parse(String(app.host.calls().find((c) => c.name === "ext.card")!.data));
  expect([card.title, card.component, card.colour, card.pictureShape]).toEqual(["Move 86 · against Leetcat", "board", "success", "square"]);
  expect([card.props.size, card.props.move, card.props.moves]).toEqual([9, 86, GAME]);
  expect(card.link.url).toBe("https://online-go.com/game/93251400");
  // A headless run draws no offscreen canvas: the card goes with no still, as on a device where `convertToBlob` fails.
  expect(card.picture).toBe(undefined);
  expect(JSON.stringify(card.props).length).toBeLessThan(8 * 1024);
});

test("the_arrows_go_to_the_games_ends_and_step_through_it", async () => {
  const { game } = await import("./host.fixture");
  const h = host({ records: { "games/93251400": game(0, GAME) } });
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...h, params: { view: "game", props: { game: 93251400 } } }, network: {} });
  await app.waitFor("text:Move 86 of 86");
  await app.press("label:The first move");
  await app.waitFor("text:Move 0 of 86");
  await app.press("label:The move after");
  await app.waitFor("text:Move 1 of 86");
  await app.press("label:The last move");
  await app.waitFor("text:Move 86 of 86");
});

test("the_share_button_beside_the_main_one_asks_which_chat", async () => {
  const { game } = await import("./host.fixture");
  const h = host({ records: { "games/93251400": game(0, GAME) }, chat: "Lolly" });
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...h, params: { view: "game", props: { game: 93251400 } } }, network: {} });
  await app.waitFor("text:Move 86 of 86");
  await app.press("label:Share in another chat");
  await app.waitUntil(() => app.host.calls().some((c) => c.name === "ext.card"));
  const card = JSON.parse(String(app.host.calls().find((c) => c.name === "ext.card")!.data));
  expect([card.pick, card.component, card.ratio]).toEqual([true, "board", 0.9]);
});

test("the_keys_step_the_game_change_its_line_and_share_the_move", async () => {
  const { game, keysOf } = await import("./host.fixture");
  const h = host({ records: { "games/93251400": game(0, GAME), "study/93251400/head": { generation: 1, pieces: 1 }, "study/93251400/g1/0000": JSON.stringify({ marks: {}, notes: {}, branches: [{ id: "v1", parent: "", at: 30, moves: "aaab" }] }) }, chat: "Lolly" });
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...h, params: { view: "game", props: { game: 93251400 } } }, network: {} });
  await app.waitFor("text:Move 86 of 86");
  const press = async (key: string, shows: string) => {
    await app.host.send("key", { key });
    await app.waitFor(`text:${shows}`);
  };
  await press("right", "Move 86 of 86");
  await press("left", "Move 85 of 86");
  await press("pageup", "Move 75 of 86");
  await press("pagedown", "Move 85 of 86");
  await press("home", "Move 0 of 86");
  // The variation leaves the game after move 30: down goes to its first own move, and up to the game's at that move.
  await press("down", "Move 31 of 32");
  await press("down", "Move 31 of 32");
  await press("up", "Move 31 of 86");
  await press("end", "Move 86 of 86");
  expect(keysOf(app.host.calls())).toEqual({ left: "move", right: "move", up: "branch", down: "branch", enter: "share", pageup: "ten moves", pagedown: "ten moves", home: "ends", end: "ends" });
  await app.host.send("key", { key: "enter" });
  await app.waitUntil(() => app.host.calls().some((c) => c.name === "ext.card"));
  expect(JSON.parse(String(app.host.calls().find((c) => c.name === "ext.card")!.data)).title).toBe("Move 86 · against Leetcat");
});

test("a_game_with_no_variation_names_no_key_for_its_branches", async () => {
  const { game, keysOf } = await import("./host.fixture");
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...host({ records: { "games/93251400": game(0, GAME) } }), params: { view: "game", props: { game: 93251400 } } }, network: {} });
  await app.waitFor("text:Move 86 of 86");
  expect(Object.keys(keysOf(app.host.calls()))).toEqual(["left", "right", "enter", "pageup", "pagedown", "home", "end"]);
});
