// The tree of a game's moves: the game itself, and the variations that a person plays from any of its moves, each one a
// line that leaves another line after a move. It is what the pane's tree draws, what a stone played on the board adds to,
// and what a shared board carries, so that a reader walks the same lines. Nothing here fetches or keeps anything: the
// component imports it (`board.tsx`), and so it travels to a chat's members.
import { letters, type Move, movesOfLetters, other, type Stone } from "./go";

/** A variation: the line it leaves (`""` for the game), after how many of that line's moves, and its own moves as letters. */
export interface Branch {
  id: string;
  parent: string;
  at: number;
  moves: string;
}

/** The game's own moves, and the variations played from them. */
export interface Tree {
  trunk: readonly Move[];
  branches: readonly Branch[];
  /** Who plays the game's first move: White after a handicap. */
  first: Stone;
}

/** A place in the tree: a line (`""` for the game), and how many moves were played to get there along it. */
export interface Spot {
  line: string;
  move: number;
}

/** The line named `id`, or none for the game itself and for a name that no line has. */
const branchOf = (t: Tree, id: string): Branch | undefined => (id === "" ? undefined : t.branches.find((b) => b.id === id));

/** Every move from the board's first to the end of the line `id`: its parents' moves up to where it leaves them, then its own. */
export function movesOf(t: Tree, id: string): Move[] {
  const b = branchOf(t, id);
  if (!b) return [...t.trunk];
  const before = movesOf(t, b.parent).slice(0, b.at);
  const last = before[before.length - 1]?.colour;
  return [...before, ...movesOfLetters(b.moves, last ? other(last) : t.first)];
}

/** How many moves the line `id` has, its parents' included. */
export const endOf = (t: Tree, id: string): number => {
  const b = branchOf(t, id);
  return b ? b.at + b.moves.length / 2 : t.trunk.length;
};

/**
 * `spot` as the tree names it: on a line that exists, within its moves, and on the parent's line while it is at or before
 * the move where its own line leaves it. So one place has one name, whichever line it was reached by.
 */
export function settle(t: Tree, spot: Spot): Spot {
  let line = branchOf(t, spot.line) ? spot.line : "";
  const move = Math.max(0, Math.min(endOf(t, line), Math.round(spot.move)));
  for (let b = branchOf(t, line); b && move <= b.at; b = branchOf(t, line)) line = b.parent;
  return { line, move };
}

/** The name under which a place's marks and note are kept: the move's number in the game, `<line>:<move>` in a variation. */
export const keyOf = (spot: Spot): string => (spot.line === "" ? String(spot.move) : `${spot.line}:${spot.move}`);

/** The variations that start right after `spot`, in the order they were played. */
export const nextOf = (t: Tree, spot: Spot): Branch[] => t.branches.filter((b) => b.parent === spot.line && b.at === spot.move);

/** The place on the line drawn over (-1) or under (1) the one of `spot`: at the same move, or at that line's own first one. None past the last line. */
export function lineBeside(t: Tree, spot: Spot, by: 1 | -1): Spot | undefined {
  const lines = ["", ...new Set(layout(t).nodes.map((n) => n.line).filter((id) => id !== ""))];
  const line = lines[lines.indexOf(spot.line) + by];
  return line === undefined ? undefined : { line, move: Math.max(spot.move, (branchOf(t, line)?.at ?? -1) + 1) };
}

const same = (a: Move | undefined, b: Move): boolean => !!a && letters(a) === letters(b);

/**
 * The tree after `move` is played at `spot`, and the place it leads to. A move that the line already has next only steps
 * to it, and so does one that starts a variation already there. A move at the end of a variation goes on with it; any
 * other one starts a new variation.
 */
export function playAt(t: Tree, spot: Spot, move: Move): { tree: Tree; spot: Spot } {
  const here = settle(t, spot);
  const line = movesOf(t, here.line);
  if (same(line[here.move], move)) return { tree: t, spot: { line: here.line, move: here.move + 1 } };
  const known = nextOf(t, here).find((b) => b.moves.slice(0, 2) === letters(move));
  if (known) return { tree: t, spot: { line: known.id, move: here.move + 1 } };
  if (here.line !== "" && here.move === line.length) {
    const branches = t.branches.map((b) => (b.id === here.line ? { ...b, moves: b.moves + letters(move) } : b));
    return { tree: { ...t, branches }, spot: { line: here.line, move: here.move + 1 } };
  }
  const ids = new Set(t.branches.map((b) => b.id));
  let n = t.branches.length + 1;
  while (ids.has(`v${n}`)) n++;
  const added: Branch = { id: `v${n}`, parent: here.line, at: here.move, moves: letters(move) };
  return { tree: { ...t, branches: [...t.branches, added] }, spot: { line: added.id, move: here.move + 1 } };
}

/** A stone's room in the drawn tree, in points, and the rows of it in view at once. */
export const CELL = 34;
export const ROW = 36;
export const ROWS = 3;
/** The drawn tree's height for `rows` rows of moves: three at most show at once. */
export const treeHeight = (rows: number): number => Math.min(ROWS, Math.max(1, rows)) * ROW + 8;

/** A move drawn in the tree: its line and number, the row it is drawn on, and whose stone it is. */
export interface Node {
  line: string;
  move: number;
  row: number;
  colour: Stone;
  /** A pass has no stone on the board. */
  pass: boolean;
}

/** A variation's start, as the tree draws it: from the move it leaves, on that move's row, to its first move. */
export interface Link {
  from: { move: number; row: number };
  to: { move: number; row: number };
}

/**
 * Where each move of the tree is drawn: the game on the first row, and each variation on a row of its own under the
 * line that it leaves, in the order of a walk through the tree.
 */
export function layout(t: Tree): { nodes: Node[]; links: Link[]; rows: number } {
  const nodes: Node[] = [];
  const links: Link[] = [];
  let rows = 0;
  const walk = (id: string, from: number, parentRow: number) => {
    const row = rows++;
    const moves = movesOf(t, id);
    for (let i = from; i < moves.length; i++) nodes.push({ line: id, move: i + 1, row, colour: moves[i]!.colour, pass: !moves[i]!.at });
    if (id !== "") links.push({ from: { move: from, row: parentRow }, to: { move: from + 1, row } });
    for (const b of t.branches.filter((one) => one.parent === id).sort((a, c) => a.at - c.at)) walk(b.id, b.at, row);
  };
  walk("", 0, 0);
  return { nodes, links, rows };
}

/** Whether the move `move` of `line` is on the way from the board's first move through `spot`'s line to its end. */
export function onWay(t: Tree, spot: Spot, line: string, move: number): boolean {
  let child: Branch | undefined;
  for (let id = spot.line; ; ) {
    if (id === line) return child ? move <= child.at : true;
    child = branchOf(t, id);
    if (!child) return false;
    id = child.parent;
  }
}

/** The variations that lead to `spot`'s line, the nearest last. */
export function chainOf(t: Tree, line: string): Branch[] {
  const chain: Branch[] = [];
  for (let b = branchOf(t, line); b; b = branchOf(t, b.parent)) chain.unshift(b);
  return chain;
}
