// The rules of Go that OGS needs, its own and small (no outside library): play a move, take the groups that it leaves with
// no liberty, keep the point of a ko, and replay a game to a move. A move is legal on an empty point that is not the ko's,
// and that leaves its own group a liberty once it took what it takes.

export type Stone = "b" | "w";
export type Point = Stone | undefined;

/** A point of the board, `x` and `y` from 0 at the top left. */
export interface At {
  x: number;
  y: number;
}

/** A move: a colour and a point; no point is a pass. */
export interface Move {
  colour: Stone;
  at?: At;
}

/** A mark that a person puts on a point while they study a game, as OGS's tools do. */
export type Mark = At & ({ kind: "triangle" | "square" | "circle" | "cross" } | { kind: "label"; text: string });

/** A position: the points, row by row; the stones each colour took; the last move; the point that a ko forbids next. */
export interface Position {
  size: number;
  points: Point[][];
  taken: { b: number; w: number };
  last?: At;
  ko?: At;
}

export const empty = (size: number): Position => ({ size, points: Array.from({ length: size }, () => Array<Point>(size).fill(undefined)), taken: { b: 0, w: 0 } });

export const other = (s: Stone): Stone => (s === "b" ? "w" : "b");

function near(size: number, { x, y }: At): At[] {
  const all = [
    { x: x - 1, y },
    { x: x + 1, y },
    { x, y: y - 1 },
    { x, y: y + 1 },
  ];
  return all.filter((p) => p.x >= 0 && p.y >= 0 && p.x < size && p.y < size);
}

/** The group at a point, and how many liberties it has. */
export function group(p: Position, at: At): { stones: At[]; liberties: number } {
  const colour = p.points[at.y]![at.x];
  const seen = new Set<number>();
  const free = new Set<number>();
  const stones: At[] = [];
  const todo = [at];
  while (todo.length > 0) {
    const here = todo.pop()!;
    const id = here.y * p.size + here.x;
    if (seen.has(id)) continue;
    seen.add(id);
    stones.push(here);
    for (const n of near(p.size, here)) {
      const there = p.points[n.y]![n.x];
      if (there === undefined) free.add(n.y * p.size + n.x);
      else if (there === colour) todo.push(n);
    }
  }
  return { stones, liberties: free.size };
}

/**
 * The position after a move: its stone, the stones of the other colour that it leaves with no liberty taken off, and the
 * ko's point when it took one stone with a stone that has one liberty left. A pass changes nothing but the ko.
 */
export function play(p: Position, move: Move): Position {
  if (!move.at) return { ...p, last: undefined, ko: undefined };
  const points = p.points.map((row) => [...row]);
  const next: Position = { size: p.size, points, taken: { ...p.taken }, last: move.at };
  points[move.at.y]![move.at.x] = move.colour;
  const took: At[] = [];
  for (const n of near(p.size, move.at)) {
    if (points[n.y]![n.x] === other(move.colour)) {
      const g = group(next, n);
      if (g.liberties === 0) {
        for (const s of g.stones) points[s.y]![s.x] = undefined;
        took.push(...g.stones);
      }
    }
  }
  next.taken[move.colour] += took.length;
  const own = group(next, move.at);
  if (took.length === 1 && own.stones.length === 1 && own.liberties === 1) next.ko = took[0];
  return next;
}

/** Whether `move` may be played on `p`: an empty point that is not the ko's, and that leaves its group a liberty. */
export function legal(p: Position, move: Move): boolean {
  if (!move.at) return true;
  const { x, y } = move.at;
  if (p.points[y]![x] !== undefined) return false;
  if (p.ko && p.ko.x === x && p.ko.y === y) return false;
  return group(play(p, move), move.at).liberties > 0;
}

/** The stones on the board before the first move, as letters by colour: a handicap's, as OGS's `initial_state` writes them. */
export type Setup = { black?: string; white?: string };

/** An empty board with the stones of `setup` on it. */
function setUp(size: number, setup: Setup | undefined): Position {
  const p = empty(size);
  for (const [colour, text] of [["b", setup?.black ?? ""], ["w", setup?.white ?? ""]] as const) {
    for (const m of movesOfLetters(text, colour, true)) {
      if (m.at && m.at.x < size && m.at.y < size) p.points[m.at.y]![m.at.x] = colour;
    }
  }
  return p;
}

/** The position after the first `n` moves, from the stones of `setup`. */
export const replay = (size: number, moves: readonly Move[], n: number, setup?: Setup): Position => moves.slice(0, n).reduce(play, setUp(size, setup));

/** A point as two letters, `aa` at the top left, as SGF and OGS write them; `tt` for a pass. */
export const letters = (m: Move): string => (m.at ? String.fromCharCode(97 + m.at.x, 97 + m.at.y) : "tt");

/** Moves as their letters, one after the other: their colours alternate, as a game's do. */
export const lettersOf = (moves: readonly Move[]): string => moves.map(letters).join("");

/** The moves that `text` writes as letters, alternating from `first`; with `same`, all of `first`'s colour (a setup's stones). */
export function movesOfLetters(text: string, first: Stone = "b", same = false): Move[] {
  const moves: Move[] = [];
  for (let i = 0; i + 1 < text.length; i += 2) {
    const pair = text.slice(i, i + 2);
    const colour = same || i % 4 === 0 ? first : other(first);
    moves.push(pair === "tt" ? { colour } : { colour, at: { x: pair.charCodeAt(0) - 97, y: pair.charCodeAt(1) - 97 } });
  }
  return moves;
}

/** The moves of OGS's `gamedata.moves`: `[x, y, …]` each, from 0, with `[-1, -1]` for a pass, alternating from `first`. */
export function movesOfGamedata(moves: readonly unknown[], first: Stone = "b"): Move[] {
  return moves.flatMap((m, i) => {
    if (!Array.isArray(m) || typeof m[0] !== "number" || typeof m[1] !== "number") return [];
    const colour = i % 2 === 0 ? first : other(first);
    return [m[0] < 0 ? { colour } : { colour, at: { x: m[0], y: m[1] } }];
  });
}
