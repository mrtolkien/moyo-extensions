// The tree of a game's moves (`tree.ts`), what a card carries of it (`card.ts`), and the marks on a board (`marks.ts`). Run
// here after `just extension-kit` on this folder: `nsh test tree.test.ts`.
import { expect, test } from "nsh/test";
import { boardProps, ratioOf, sound, treeOf } from "./card";
import { gameOf, namesOf, readSan, START } from "./chess";
import { squareAt } from "./chessboard";
import { marked } from "./marks";
import { INKS } from "./theme";
import { endOf, keyOf, layout, lineBeside, movesOf, onWay, playAt, settle, type Tree } from "./tree";

const letters = (...sans: string[]) => gameOf(START, sans, readSan).letters;
const TRUNK = letters("e4", "e5", "Nf3", "Nc6", "Bb5");
const game = (): Tree => ({ trunk: TRUNK, branches: [] });
/** The letters of the last of `sans`, played from the start. */
const last = (...sans: string[]) => letters(...sans).slice(-2);
const D4 = last("e4", "e5", "d4");
const EXD4 = last("e4", "e5", "d4", "exd4");

test("a_move_that_the_line_has_next_only_steps_to_it", () => {
  const played = playAt(game(), { line: "", move: 1 }, last("e4", "e5"));
  expect(played.tree.branches).toEqual([]);
  expect(played.spot).toEqual({ line: "", move: 2 });
});

test("another_move_starts_a_variation_and_the_next_goes_on_with_it", () => {
  const one = playAt(game(), { line: "", move: 2 }, D4);
  expect(one.tree.branches).toEqual([{ id: "v1", parent: "", at: 2, moves: D4 }]);
  expect(one.spot).toEqual({ line: "v1", move: 3 });
  const two = playAt(one.tree, one.spot, EXD4);
  expect(two.tree.branches).toEqual([{ id: "v1", parent: "", at: 2, moves: D4 + EXD4 }]);
  expect(endOf(two.tree, "v1")).toBe(4);
  expect(namesOf(undefined, movesOf(two.tree, "v1"))).toEqual(["e4", "e5", "d4", "exd4"]);
  // The same first move again, from the game, goes into the variation that is there.
  expect(playAt(two.tree, { line: "", move: 2 }, D4).spot).toEqual({ line: "v1", move: 3 });
  // A move in the middle of the variation starts one of its own.
  const three = playAt(two.tree, { line: "v1", move: 3 }, last("e4", "e5", "d4", "d6"));
  expect(three.tree.branches[1]).toEqual({ id: "v2", parent: "v1", at: 3, moves: last("e4", "e5", "d4", "d6") });
});

test("a_place_has_one_name_whichever_line_reached_it", () => {
  const t: Tree = { ...game(), branches: [{ id: "v1", parent: "", at: 2, moves: D4 + EXD4 }] };
  expect(settle(t, { line: "v1", move: 2 })).toEqual({ line: "", move: 2 });
  expect(settle(t, { line: "v1", move: 9 })).toEqual({ line: "v1", move: 4 });
  expect(settle(t, { line: "gone", move: 3 })).toEqual({ line: "", move: 3 });
  expect([keyOf({ line: "", move: 3 }), keyOf({ line: "v1", move: 3 })]).toEqual(["3", "v1:3"]);
  expect(lineBeside(t, { line: "", move: 0 }, 1)).toEqual({ line: "v1", move: 3 });
  expect(lineBeside(t, { line: "v1", move: 3 }, 1)).toBe(undefined);
});

test("each_variation_is_drawn_on_a_row_under_the_line_it_leaves", () => {
  const t: Tree = { ...game(), branches: [{ id: "v1", parent: "", at: 2, moves: D4 + EXD4 }, { id: "v2", parent: "v1", at: 3, moves: EXD4 }] };
  const drawn = layout(t);
  expect(drawn.rows).toBe(3);
  expect(drawn.nodes.filter((n) => n.row === 1).map((n) => n.move)).toEqual([3, 4]);
  expect(drawn.links).toEqual([{ from: { move: 2, row: 0 }, to: { move: 3, row: 1 } }, { from: { move: 3, row: 1 }, to: { move: 4, row: 2 } }]);
  const spot = { line: "v2", move: 4 };
  expect([onWay(t, spot, "", 2), onWay(t, spot, "", 3), onWay(t, spot, "v1", 3), onWay(t, spot, "v1", 4), onWay(t, spot, "v2", 4)]).toEqual([true, false, true, false, true]);
});

test("a_card_carries_the_tree_and_a_reader_gets_the_same_place", () => {
  const t: Tree = { ...game(), branches: [{ id: "v1", parent: "", at: 2, moves: D4 + EXD4 }] };
  const marks = { "v1:4": marked([], "circle", 27, INKS[0]!), "3": marked([], "arrow", 5, INKS[1]!, 33), "4": [] };
  const props = boardProps(t, { line: "v1", move: 4 }, marks, true);
  expect(props).toEqual({ trunk: TRUNK, branches: t.branches, line: "v1", move: 4, flipped: true, marks: { "v1:4": marks["v1:4"], "3": marks["3"] } });
  expect(treeOf(props)).toEqual({ tree: t, spot: { line: "v1", move: 4 } });
  // A game with no variation carries its moves and its place alone.
  expect(boardProps(game(), { line: "", move: 5 }, {}, false)).toEqual({ trunk: TRUNK, move: 5 });
});

test("a_card_with_many_variations_stays_under_its_limit", () => {
  const branches = Array.from({ length: 400 }, (_, i) => ({ id: `v${i + 1}`, parent: "", at: i % 5, moves: D4.repeat(10) }));
  const notes = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [String(i), marked([], "arrow", 1, INKS[1]!, 18)]));
  const long = { ...game(), trunk: TRUNK.repeat(80), branches };
  const props = boardProps(long, { line: "v400", move: 6 }, notes, false);
  expect(JSON.stringify(props).length).toBeLessThan(8 * 1024);
  // The variation shown always travels.
  expect(props.branches!.some((b) => b.id === "v400")).toBe(true);
});

test("a_card_whose_variations_leave_themselves_is_not_walked", () => {
  const round = [{ id: "a", parent: "b", at: 1, moves: D4 }, { id: "b", parent: "a", at: 1, moves: D4 }];
  expect(sound({ ...game(), branches: round })).toBe(false);
  expect(sound({ ...game(), branches: [{ id: "a", parent: "", at: 2, moves: D4 }] })).toBe(true);
});

test("a_card_with_a_tree_is_taller_than_one_without", () => {
  expect(ratioOf(1)).toBe(0.9);
  expect(ratioOf(3)).toBeLessThan(ratioOf(1));
  expect(ratioOf(3)).toBeGreaterThanOrEqual(0.67);
});

test("a_mark_put_again_goes_and_in_another_colour_changes", () => {
  const one = marked([], "arrow", 12, INKS[0]!, 28);
  expect(one).toEqual([{ at: 12, to: 28, kind: "arrow" }]);
  expect(marked(one, "arrow", 12, INKS[0]!, 28)).toEqual([]);
  expect(marked(one, "arrow", 12, INKS[1]!, 28)).toEqual([{ at: 12, to: 28, kind: "arrow", ink: INKS[1]! }]);
  // An arrow, a circle and a letter may share a square; two letters take the next free ones.
  const all = marked(marked(marked(one, "circle", 12, INKS[2]!), "label", 12, INKS[0]!), "label", 13, INKS[0]!);
  expect(all.map((m) => (m.kind === "label" ? m.text : m.kind))).toEqual(["arrow", "circle", "A", "B"]);
  expect(marked([], "arrow", 12, INKS[0]!, 12)).toEqual([]);
});

test("a_press_names_the_square_under_it_from_both_sides", () => {
  expect([squareAt(1, 799, 800), squareAt(799, 1, 800), squareAt(1, 799, 800, true), squareAt(801, 5, 800)]).toEqual([0, 63, 63, undefined]);
});
