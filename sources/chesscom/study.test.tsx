// What the person studies of a game (`study.ts`, `game.tsx`): it is kept and read back whole, a piece moves only where the
// rules let it, and the board's share puts its card in the draft. Run here after `just extension-kit` on this folder:
// `nsh test study.test.tsx`.
import { type App, expect, open, test } from "nsh/test";
import { cardOf, game, host, kept, keysOf, LETTERS } from "./host.fixture";
import { PIECE, piecesOf } from "./study";
import { INKS, RING } from "./theme";

const round = (study: object, cut = false) => open("./study.fixture.tsx", { width: 300, height: 200, host: { ...host(), params: { study, cut } } });

test("a_study_is_kept_and_read_back", async () => {
  const study = { marks: { "30": [{ at: 5, kind: "circle" }] }, notes: { "30": "Too slow" } };
  await (await round(study)).waitFor("text:whole in 1");
  // A save cut short leaves the study before it whole.
  await (await round(study, true)).waitFor("text:whole in 1");
});

test("a_study_over_a_records_32_kb_is_cut_by_bytes_and_read_whole", async () => {
  // 12,000 letters of 3 bytes each: 36 KB in one piece if it were cut by letters.
  const study = { marks: {}, notes: { "30": "棋".repeat(12_000) } };
  const bytes = (t: string) => new TextEncoder().encode(JSON.stringify(t)).length;
  for (const piece of piecesOf(JSON.stringify(study))) expect(bytes(piece)).toBeLessThanOrEqual(PIECE + 2);
  await (await round(study)).waitFor("text:whole in 2");
  // A letter of two halves is never cut.
  expect(piecesOf("😀".repeat(10), 10)).toEqual(Array.from({ length: 5 }, () => "😀😀"));
});

const openGame = async (records = kept(game()), chat?: string) => {
  const h = host({ records, ...(chat ? { chat } : {}) });
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...h, params: { view: "game", props: { game: "game0000" } } }, network: {} });
  await app.waitFor("text:/^Share /");
  return { app, h };
};
/** The board's words for the place shown. */
const place = (app: App, words: string) => app.waitFor(`label:The board at ${words}`);
/** A press on a square, on the board seen from White's side. */
const square = async (app: App, name: string, flipped = false) => {
  const { width } = app.layout("label:/, in play$/")!;
  const [x, y] = [name.charCodeAt(0) - 97, 8 - Number(name[1])].map((n) => ((flipped ? 7 - n : n) + 0.5) * (width / 8));
  await app.press("label:/, in play$/", { position: { x: x!, y: y! } });
};
const branches = (h: { records: Map<string, unknown> }) => {
  const head = h.records.get("study/game0000/head") as { generation: number } | undefined;
  return head ? (JSON.parse(String(h.records.get(`study/game0000/g${head.generation}/0000`))) as { branches?: { at: number; moves: string }[]; marks: Record<string, object[]> }) : undefined;
};

test("a_game_opens_at_its_last_move_and_the_arrows_step_through_it", async () => {
  const { app } = await openGame();
  await place(app, "17. Rd8#");
  await app.press("label:The start");
  await place(app, "the start");
  await app.press("label:The move after");
  await place(app, "1. e4");
  await app.press("label:The last move");
  await place(app, "17. Rd8#");
});

test("a_piece_moves_by_two_presses_only_where_the_rules_let_it", async () => {
  const { app, h } = await openGame();
  await app.press("label:The start");
  // Not White's to move, then a pawn that goes three squares: nothing moves.
  await square(app, "e7");
  await square(app, "e5");
  await square(app, "d2");
  await square(app, "d5");
  await place(app, "the start");
  // The game's own move steps to it, and another one starts a variation.
  await square(app, "e2");
  await square(app, "e4");
  await place(app, "1. e4");
  expect(branches(h)?.branches).toBe(undefined);
  await square(app, "c7");
  await square(app, "c5");
  await place(app, "1… c5");
  await app.waitUntil(() => branches(h)?.branches?.length === 1);
  expect(branches(h)!.branches![0]!.at).toBe(1);
  // Back at the first move, the pane offers both ways on.
  await app.press("label:The move before");
  await app.press("text:1… e5");
  await place(app, "1… e5");
  await app.press("label:The move before");
  await app.press("text:1… c5");
  await place(app, "1… c5");
});

test("a_pawn_at_the_last_rank_asks_for_its_piece", async () => {
  const setup = "3r4/2P1P3/8/8/8/k7/8/K7 w - - 0 60";
  const { app } = await openGame(kept(game(0, { setup, moves: "", final: "3r4/2P1P3/8/8/8/k7/8/K7" })));
  await square(app, "c7");
  await square(app, "d8");
  await app.waitFor("label:Queen");
  await app.press("label:Leave the pawn where it was", { position: { x: 5, y: 300 } });
  expect(app.shows("label:Queen")).toBe(false);
  await place(app, "the start");
  await square(app, "c7");
  await square(app, "d8");
  await app.press("label:Knight");
  await place(app, "60. cxd8=N");
});

test("black_sees_the_board_from_their_side", async () => {
  const { app } = await openGame(kept(game(0, { side: "b", outcome: "lost", result: "Lost by checkmate" })));
  await app.press("label:The start");
  await square(app, "g1", true);
  await square(app, "f3", true);
  await place(app, "1. Nf3");
  await app.host.send("key", { key: "f" });
  await square(app, "g8");
  await square(app, "f6");
  await place(app, "1… Nf6");
});

/** A finger that goes from one square to another, on the board seen from White's side. */
const drag = async (app: App, from: string, to: string) => {
  const { width } = app.layout("label:/, in play$/")!;
  const spot = (name: string) => ({ x: (name.charCodeAt(0) - 96.5) * (width / 8), y: (8.5 - Number(name[1])) * (width / 8) });
  const [a, b] = [spot(from), spot(to)];
  const way = [0.2, 0.6, 1].map((n) => ({ type: "move" as const, position: { x: a.x + (b.x - a.x) * n, y: a.y + (b.y - a.y) * n } }));
  await app.touch([{ id: 1, actions: [{ type: "down", target: "label:/, in play$/", position: a }, ...way, { type: "up" }] }]);
};

test("a_drag_moves_a_piece_where_the_rules_let_it_and_draws_an_arrow", async () => {
  const { app, h } = await openGame();
  await app.press("label:The start");
  await drag(app, "e2", "e5");
  await place(app, "the start");
  await drag(app, "e2", "e4");
  await place(app, "1. e4");
  await app.press("label:Arrow");
  await drag(app, "g8", "f6");
  await app.waitUntil(() => branches(h)?.marks["1"]?.length === 1);
  expect(branches(h)!.marks["1"]).toEqual([{ at: 62, to: 45, kind: "arrow" }]);
  await place(app, "1. e4");
});

test("marks_are_kept_at_their_move_in_the_colour_chosen", async () => {
  const { app, h } = await openGame();
  await app.press(`label:${RING === "circle" ? "Circle" : "Square"}`);
  await app.press(`label:Marks in ${INKS[0]}`);
  await square(app, "d8");
  await app.waitUntil(() => branches(h)?.marks["33"]?.length === 1);
  expect(branches(h)!.marks["33"]).toEqual([{ at: 59, kind: RING, ink: INKS[1]! }]);
  await square(app, "d8");
  await app.waitUntil(() => branches(h)?.marks["33"]?.length === 0);
});

test("a_save_keeps_what_another_device_kept_meanwhile", async () => {
  const { app, h } = await openGame();
  await app.press("label:The start");
  // The phone plays 1. d4 there, and writes at it, while this pane is open.
  h.records.set("study/game0000/head", { generation: 1, pieces: 1 });
  h.records.set("study/game0000/g1/0000", JSON.stringify({ marks: {}, notes: { "33": "From the phone", "v1:1": "The queen's pawn" }, branches: [{ id: "v1", parent: "", at: 0, moves: "lB" }] }));
  // 1. c4 here, with a letter on it: the variation's name was `v1` here too.
  await square(app, "c2");
  await square(app, "c4");
  await app.press("label:Letter");
  await square(app, "c4");
  await app.waitUntil(() => Object.keys(branches(h)?.marks ?? {}).length === 1);
  const kept = branches(h) as unknown as { notes: object; marks: object; branches: { id: string; moves: string }[] };
  expect(kept.notes).toEqual({ "33": "From the phone", "v1:1": "The queen's pawn" });
  expect(kept.branches.map((b) => [b.id, b.moves])).toEqual([["v1", "lB"], ["v2", "kA"]]);
  expect(kept.marks).toEqual({ "v2:1": [{ at: 26, kind: "label", text: "A" }] });
  await place(app, "1. c4");
});

test("a_mark_leaves_the_ones_that_another_device_put_at_the_same_move", async () => {
  const { app, h } = await openGame();
  h.records.set("study/game0000/head", { generation: 1, pieces: 1 });
  h.records.set("study/game0000/g1/0000", JSON.stringify({ marks: { "33": [{ at: 1, kind: RING }] }, notes: {} }));
  await app.press("label:Letter");
  await square(app, "b4");
  await app.waitUntil(() => branches(h)?.marks["33"]?.length === 2);
  expect(branches(h)!.marks["33"]).toEqual([{ at: 1, kind: RING }, { at: 25, kind: "label", text: "A" }]);
});

test("a_study_whose_pieces_are_on_their_way_is_waited_for_and_never_replaced", async () => {
  // The record that names two pieces came to this device before the second one.
  const text = JSON.stringify({ marks: { "33": [{ at: 1, kind: RING }] }, notes: { "33": "My long note" } });
  const { app, h } = await openGame({ ...kept(game()), "study/game0000/head": { generation: 1, pieces: 2 }, "study/game0000/g1/0000": text.slice(0, 20) });
  await app.waitFor("text:/not all here yet/");
  // A mark is drawn, and kept with the study once that is here; no note is written over the one not seen.
  await app.press("label:Letter");
  await square(app, "a4");
  await app.waitFor("text:/not all here yet/");
  expect(h.records.get("study/game0000/head")).toEqual({ generation: 1, pieces: 2 });
  h.records.set("study/game0000/g1/0001", text.slice(20));
  // The pane reads it again by itself.
  await app.waitUntil(() => (h.records.get("study/game0000/head") as { generation: number }).generation === 2);
  expect(branches(h)!.marks["33"]!.length).toBe(2);
  expect((branches(h) as unknown as { notes: object }).notes).toEqual({ "33": "My long note" });
  expect(app.shows("text:/not all here yet/")).toBe(false);
  await app.type("label:/^Note at/", "!");
  await app.waitUntil(() => JSON.stringify(branches(h)).includes("My long note!"));
});

test("a_step_to_where_a_variation_starts_keeps_the_share_button_in_view", async () => {
  const h = host({ records: { ...kept(game()), "study/game0000/head": { generation: 1, pieces: 1 }, "study/game0000/g1/0000": JSON.stringify({ marks: {}, notes: {}, branches: [{ id: "v1", parent: "", at: 0, moves: "lB" }] }) } });
  const app = await open("./game.tsx", { width: 560, height: 800, host: { ...h, params: { view: "game", props: { game: "game0000" } } }, network: {} });
  await app.waitFor("text:/^Share /");
  await app.press("label:The start");
  await app.waitFor("text:From here:");
  const share = app.layout("label:Share in another chat")!;
  expect(share.y + share.height).toBeLessThanOrEqual(800);
});

test("a_narrow_pane_keeps_its_buttons_and_the_players_name_in_view", async () => {
  const records = kept(game(0, { opponent: "AnOpponentWithALongName", result: "Lost by the king in the centre" }));
  for (const width of [240, 320, 360]) {
    const app = await open("./game.tsx", { width, height: 900, host: { ...host({ records }), params: { view: "game", props: { game: "game0000" } } }, network: {} });
    await app.waitFor("text:/^Share /");
    for (const name of ["The start", "The move after", "The last move", "Move pieces", "Turn the board"]) {
      const at = app.layout(`label:${name}`)!;
      expect(at.x >= 0 && at.x + at.width <= width).toBe(true);
    }
    const result = app.layout("text:Lost by the king in the centre")!;
    expect(result.x + result.width).toBeLessThanOrEqual(width - 16);
    expect(app.layout("text:AnOpponentWithALongName")!.width).toBeGreaterThan(110);
  }
});

test("share_puts_the_board_card_with_its_props_in_the_draft", async () => {
  const { app } = await openGame(kept(game()), "Lolly");
  await app.press("text:Share 17. Rd8# with Lolly");
  await app.waitUntil(() => app.host.calls().some((c) => c.name === "ext.card"));
  const card = cardOf(app.host.calls());
  expect([card.title, card.component, card.fullWidth, card.ratio, card.pick]).toEqual(["17. Rd8# · against Duke", "board", true, 0.9, undefined]);
  expect(card.props).toEqual({ trunk: LETTERS, move: 33 });
  expect(card.facts.map((f: { value: string }) => f.value)).toEqual(["10+0 rapid", "Won by checkmate", "Philidor Defense"]);
  expect(card.link.url).toContain("game0000");
  // The button beside it asks which chat.
  await app.press("label:Share in another chat");
  await app.waitUntil(() => cardOf(app.host.calls()).pick === true);
});

test("with_no_chat_in_use_the_pane_still_offers_to_share", async () => {
  const { app } = await openGame();
  expect(app.shows("text:Share 17. Rd8#…")).toBe(true);
});

test("the_keys_step_the_game_change_its_line_and_share_the_move", async () => {
  const { app } = await openGame({ ...kept(game()), "study/game0000/head": { generation: 1, pieces: 1 }, "study/game0000/g1/0000": JSON.stringify({ marks: {}, notes: {}, branches: [{ id: "v1", parent: "", at: 1, moves: "YI" }] }) }, "Lolly");
  const press = async (key: string, words: string) => {
    await app.host.send("key", { key });
    await place(app, words);
  };
  await press("left", "16… Nxb8");
  await press("pageup", "6… Nf6");
  await press("pagedown", "16… Nxb8");
  await press("home", "the start");
  await press("down", "1… c5");
  await press("up", "1… e5");
  await press("end", "17. Rd8#");
  expect(keysOf(app.host.calls())).toEqual({ left: "move", right: "move", up: "branch", down: "branch", enter: "share", f: "turn", pageup: "ten moves", pagedown: "ten moves", home: "ends", end: "ends" });
  await app.host.send("key", { key: "enter" });
  await app.waitUntil(() => app.host.calls().some((c) => c.name === "ext.card"));
});

test("a_game_that_is_not_kept_says_so", async () => {
  const app = await open("./game.tsx", { width: 500, height: 1000, host: { ...host(), params: { view: "game", props: { game: "gone" } } }, network: {} });
  await app.waitFor("text:This game is not kept here");
});
