// The tree of a game's moves (`tree.ts`), what a card carries of it (`card.ts`), and a study of the first format read as
// today's (`study.ts`). Run here after `just extension-kit extensions/ogs`: `nsh test tree.test.ts`.
import { expect, test } from "nsh/test";
import { boardProps, ratioOf, treeOf } from "./card";
import { movesOfLetters } from "./go";
import { upToDate } from "./study";
import { endOf, keyOf, layout, movesOf, onWay, playAt, settle, type Tree } from "./tree";

const game = (): Tree => ({ trunk: movesOfLetters("eefffegegd"), branches: [], first: "b" });
const at = (x: number, y: number) => ({ x, y });

test("a_stone_that_the_line_has_next_only_steps_to_it", () => {
  const played = playAt(game(), { line: "", move: 1 }, { colour: "w", at: at(5, 5) });
  expect(played.tree.branches).toEqual([]);
  expect(played.spot).toEqual({ line: "", move: 2 });
});

test("another_stone_starts_a_variation_and_the_next_goes_on_with_it", () => {
  const one = playAt(game(), { line: "", move: 2 }, { colour: "b", at: at(2, 2) });
  expect(one.tree.branches).toEqual([{ id: "v1", parent: "", at: 2, moves: "cc" }]);
  expect(one.spot).toEqual({ line: "v1", move: 3 });
  const two = playAt(one.tree, one.spot, { colour: "w", at: at(6, 6) });
  expect(two.tree.branches).toEqual([{ id: "v1", parent: "", at: 2, moves: "ccgg" }]);
  expect(endOf(two.tree, "v1")).toBe(4);
  // The same first stone again, from the game, goes into the variation that is there.
  expect(playAt(two.tree, { line: "", move: 2 }, { colour: "b", at: at(2, 2) }).spot).toEqual({ line: "v1", move: 3 });
  // A stone in the middle of the variation starts one of its own.
  const three = playAt(two.tree, { line: "v1", move: 3 }, { colour: "w", at: at(0, 0) });
  expect(three.tree.branches[1]).toEqual({ id: "v2", parent: "v1", at: 3, moves: "aa" });
  expect(movesOf(three.tree, "v2").map((m) => m.colour).join("")).toBe("bwbw");
});

test("a_place_has_one_name_whichever_line_reached_it", () => {
  const t: Tree = { ...game(), branches: [{ id: "v1", parent: "", at: 2, moves: "ccgg" }] };
  // Back to the move where the variation leaves the game: that move is the game's.
  expect(settle(t, { line: "v1", move: 2 })).toEqual({ line: "", move: 2 });
  expect(settle(t, { line: "v1", move: 9 })).toEqual({ line: "v1", move: 4 });
  expect(settle(t, { line: "gone", move: 3 })).toEqual({ line: "", move: 3 });
  expect([keyOf({ line: "", move: 3 }), keyOf({ line: "v1", move: 3 })]).toEqual(["3", "v1:3"]);
});

test("each_variation_is_drawn_on_a_row_under_the_line_it_leaves", () => {
  const t: Tree = { ...game(), branches: [{ id: "v1", parent: "", at: 2, moves: "ccgg" }, { id: "v2", parent: "v1", at: 3, moves: "aa" }] };
  const drawn = layout(t);
  expect(drawn.rows).toBe(3);
  expect(drawn.nodes.filter((n) => n.row === 1).map((n) => n.move)).toEqual([3, 4]);
  expect(drawn.links).toEqual([{ from: { move: 2, row: 0 }, to: { move: 3, row: 1 } }, { from: { move: 3, row: 1 }, to: { move: 4, row: 2 } }]);
  // On the way to the second variation: the game to move 2, the first variation to move 3, and all of its own.
  const spot = { line: "v2", move: 4 };
  expect([onWay(t, spot, "", 2), onWay(t, spot, "", 3), onWay(t, spot, "v1", 3), onWay(t, spot, "v1", 4), onWay(t, spot, "v2", 4)]).toEqual([true, false, true, false, true]);
});

test("a_card_carries_the_tree_and_a_reader_gets_the_same_place", () => {
  const t: Tree = { ...game(), branches: [{ id: "v1", parent: "", at: 2, moves: "ccgg" }] };
  const marks = { "v1:4": [{ x: 1, y: 1, kind: "triangle" as const }], "3": [{ x: 0, y: 0, kind: "cross" as const }] };
  const props = boardProps(9, t, { line: "v1", move: 4 }, marks);
  // An OGS from before the tree reads the line shown as plain moves.
  expect([props.moves, props.move, props.marks]).toEqual(["eeffccgg", 4, marks["v1:4"]]);
  expect(props.marked).toEqual({ "3": marks["3"] });
  const read = treeOf(props);
  expect(read.spot).toEqual({ line: "v1", move: 4 });
  expect(read.tree.branches).toEqual(t.branches);
  expect(read.tree.trunk.length).toBe(5);
  // A card of a game with no variation carries no tree, as before.
  expect(boardProps(9, game(), { line: "", move: 5 }, {}).tree).toBe(undefined);
  expect(treeOf({ size: 9, moves: "eeff", move: 2 }).tree.trunk.length).toBe(2);
});

test("a_card_with_many_variations_stays_under_its_limit", () => {
  const branches = Array.from({ length: 400 }, (_, i) => ({ id: `v${i + 1}`, parent: "", at: i % 5, moves: "abcdefghijklmnopqrst" }));
  const props = boardProps(19, { ...game(), branches }, { line: "v400", move: 6 }, {});
  expect(JSON.stringify(props).length).toBeLessThan(8 * 1024);
  // The variation shown always travels.
  expect(props.tree!.branches.some((b) => b.id === "v400")).toBe(true);
});

test("a_card_with_a_tree_is_taller_than_one_without", () => {
  expect(ratioOf(1)).toBe(0.9);
  expect(ratioOf(3)).toBeLessThan(ratioOf(1));
  expect(ratioOf(3)).toBeGreaterThanOrEqual(0.67);
});

test("a_study_of_the_first_format_is_read_as_one_variation", () => {
  const old = { marks: { "30": [{ x: 5, y: 6, kind: "triangle" as const }], b32: [{ x: 1, y: 1, kind: "cross" as const }] }, notes: { b31: "Here" }, branch: { at: 30, moves: "aaab" } };
  expect(upToDate(old)).toEqual({ marks: { "30": old.marks["30"], "b:32": old.marks.b32 }, notes: { "b:31": "Here" }, branches: [{ id: "b", parent: "", at: 30, moves: "aaab" }] });
  // A study with no variation keeps its names.
  expect(upToDate({ marks: { b32: [] }, notes: {} })).toEqual({ marks: { b32: [] }, notes: {} });
});
