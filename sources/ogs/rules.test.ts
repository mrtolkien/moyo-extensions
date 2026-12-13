// OGS's rules of Go (`go.ts`): captures of one stone and of a group, the point of a ko, a pass, and a replay of a real game,
// online-go.com's game 93251400, whose captures are counted as OGS counts them. Run here after `just extension-kit
// extensions/ogs`: `nsh test rules.test.ts`.
import { expect, test } from "nsh/test";
import { empty, legal, type Move, movesOfLetters, play, replay } from "./go";

/** Game 93251400 of online-go.com, its 86 moves as letters, and the stone that its scoring removed as dead. */
const GAME = "eefffegegdefdedfgfgghfcecddddcbdccbfhgghbchhihfdedfcgcigifecddgbehegcgcfdhbgbhahfhfgadbichbeaeafacdbcbebhbhchdhaiccabaabhedafafbhigiigficieiaibbaabiiidiaiibaghcdgidieictttt";
const REMOVED = { x: 5, y: 0 };

const at = (x: number, y: number) => ({ x, y });
const b = (x: number, y: number): Move => ({ colour: "b", at: at(x, y) });
const w = (x: number, y: number): Move => ({ colour: "w", at: at(x, y) });

test("a_stone_with_no_liberty_is_taken", () => {
  const p = [w(1, 0), b(0, 0), w(0, 1)].reduce(play, empty(9));
  expect(p.points[0]![0]).toBe(undefined);
  expect(p.taken).toEqual({ b: 0, w: 1 });
});

test("a_group_with_no_liberty_is_taken_whole", () => {
  // Two black stones on the edge, closed by three white ones.
  const p = [b(0, 0), w(2, 0), b(1, 0), w(0, 1), w(1, 1)].reduce(play, empty(9));
  expect([p.points[0]![0], p.points[0]![1]]).toEqual([undefined, undefined]);
  expect(p.taken.w).toBe(2);
});

test("a_ko_forbids_taking_back_at_once", () => {
  // The ko shape: black takes the white stone at (1,1); white may not take back at once.
  const shape = [b(1, 0), w(2, 0), b(0, 1), w(3, 1), b(1, 2), w(2, 2), w(1, 1)];
  const p = play(shape.reduce(play, empty(9)), b(2, 1));
  expect(p.points[1]![1]).toBe(undefined);
  expect(p.ko).toEqual(at(1, 1));
  expect(legal(p, w(1, 1))).toBe(false);
  // Once another move is played, it may.
  const later = play(play(p, w(8, 8)), b(7, 7));
  expect(legal(later, w(1, 1))).toBe(true);
});

test("a_pass_changes_no_stone_and_ends_the_ko", () => {
  const p = play(play(empty(9), b(4, 4)), { colour: "w" });
  expect(p.points[4]![4]).toBe("b");
  expect(p.ko).toBe(undefined);
  expect(movesOfLetters("eett").map((m) => m.at)).toEqual([at(4, 4), undefined]);
});

test("game_93251400_replays_to_move_30_as_ogs_draws_it", () => {
  const moves = movesOfLetters(GAME);
  expect(moves.length).toBe(86);
  const p = replay(9, moves, 30);
  const rows = p.points.map((row) => row.map((s) => (s === "b" ? "X" : s === "w" ? "O" : ".")).join("")).join("/");
  expect(rows).toBe("........./........./.XXXOOX../.OX.XOX../..OXXXO../.O.OOOXXX/......OX./......OOX/.........");
  expect(p.taken).toEqual({ b: 2, w: 0 });
});

test("game_93251400_replays_to_move_86_with_its_prisoners_as_ogs_counts_them", () => {
  // OGS counts the stones taken in play and the dead stones that its scoring removed: black 28, white 4.
  const p = replay(9, movesOfLetters(GAME), 86);
  const dead = p.points[REMOVED.y]![REMOVED.x];
  const prisoners = { b: p.taken.b + (dead === "w" ? 1 : 0), w: p.taken.w + (dead === "b" ? 1 : 0) };
  expect(prisoners).toEqual({ b: 28, w: 4 });
});
