// The tree of a game's moves: the game itself, and the variations that a person plays from any of its moves, each one a
// line that leaves another line after a move. It is what the pane's tree draws, what a move played on the board adds to,
// and what a shared board carries, so that a reader walks the same lines. A line is a text of two letters a move
// (`chess.ts`). Nothing here fetches or keeps anything: the component imports it (`board.tsx`), and so it travels to a
// chat's members.

/** A variation: the line it leaves (`""` for the game), after how many of that line's moves, and its own moves as letters. */
export interface Branch {
  id: string;
  parent: string;
  at: number;
  moves: string;
}

/** The game's own moves, and the variations played from them. */
export interface Tree {
  /** The position before the first move, as a FEN, when it is not the usual one. */
  setup?: string;
  trunk: string;
  branches: readonly Branch[];
}

/** A place in the tree: a line (`""` for the game), and how many moves were played to get there along it. */
export interface Spot {
  line: string;
  move: number;
}

/** The line named `id`, or none for the game itself and for a name that no line has. */
const branchOf = (t: Tree, id: string): Branch | undefined => (id === "" ? undefined : t.branches.find((b) => b.id === id));

/** Every move from the board's first to the end of the line `id`: its parents' moves up to where it leaves them, then its own. */
export function movesOf(t: Tree, id: string): string {
  const b = branchOf(t, id);
  return b ? movesOf(t, b.parent).slice(0, b.at * 2) + b.moves : t.trunk;
}

/** How many moves the line `id` has, its parents' included. */
export const endOf = (t: Tree, id: string): number => {
  const b = branchOf(t, id);
  return b ? b.at + b.moves.length / 2 : t.trunk.length / 2;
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

/**
 * The tree after the move `letters` is played at `spot`, and the place it leads to. A move that the line already has next
 * only steps to it, and so does one that starts a variation already there. A move at the end of a variation goes on with
 * it; any other one starts a new variation.
 */
export function playAt(t: Tree, spot: Spot, letters: string): { tree: Tree; spot: Spot } {
  const here = settle(t, spot);
  const line = movesOf(t, here.line);
  if (line.slice(here.move * 2, here.move * 2 + 2) === letters) return { tree: t, spot: { line: here.line, move: here.move + 1 } };
  const known = nextOf(t, here).find((b) => b.moves.slice(0, 2) === letters);
  if (known) return { tree: t, spot: { line: known.id, move: here.move + 1 } };
  if (here.line !== "" && here.move === line.length / 2) {
    const branches = t.branches.map((b) => (b.id === here.line ? { ...b, moves: b.moves + letters } : b));
    return { tree: { ...t, branches }, spot: { line: here.line, move: here.move + 1 } };
  }
  const ids = new Set(t.branches.map((b) => b.id));
  let n = t.branches.length + 1;
  while (ids.has(`v${n}`)) n++;
  const added: Branch = { id: `v${n}`, parent: here.line, at: here.move, moves: letters };
  return { tree: { ...t, branches: [...t.branches, added] }, spot: { line: added.id, move: here.move + 1 } };
}

/** The tree with the line of moves `letters` in it, from the first one, and the place at that line's end. A line has one name in each tree: another device may give the same moves another one. */
export function walkTo(t: Tree, letters: string): { tree: Tree; spot: Spot } {
  let here = { tree: t, spot: { line: "", move: 0 } as Spot };
  for (let i = 0; i + 2 <= letters.length; i += 2) here = playAt(here.tree, here.spot, letters.slice(i, i + 2));
  return here;
}

/** A move's room in the drawn tree, in points, the rows of it in view at once, and the line of numbers over them. */
export const CELL = 54;
export const ROW = 34;
export const ROWS = 3;
export const HEAD = 18;
/** The drawn tree's height for `rows` rows of moves: three at most show at once. */
export const treeHeight = (rows: number): number => HEAD + Math.min(ROWS, Math.max(1, rows)) * ROW + 4;

/** A move drawn in the tree: its line and number, and the row it is drawn on. */
export interface Node {
  line: string;
  move: number;
  row: number;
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
    for (let i = from; i < endOf(t, id); i++) nodes.push({ line: id, move: i + 1, row });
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
