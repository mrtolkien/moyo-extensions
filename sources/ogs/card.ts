// The card of a shared board: what the component draws from (`BoardProps`), made from the tree of moves at the place
// shown. Both the game's pane and the card of a game's link make it (`game.tsx`, `main.tsx`), and the component reads it
// (`board.tsx`): nothing here fetches or keeps anything.
import { lettersOf, type Mark, type Move, type Setup, type Stone } from "./go";
import { type Branch, chainOf, keyOf, movesOf, type Spot, type Tree, treeHeight } from "./tree";

/** The side of a glass button of the bar under the board, and the room around the bar and the tree, in points. */
export const BUTTON = 36;
export const PAD = 10;

/** What the component draws under its board, in points of height: the bar, and the tree when the card has variations (`rows` over 1). */
export const underOf = (rows: number): number => PAD + BUTTON + PAD + (rows > 1 ? treeHeight(rows) + PAD : 0);

/**
 * What a card is shaped like, its width over its height, for a card `width` points wide: the board, a square, then what
 * is under it. A chat's card is about 480 points wide on a computer.
 */
export const ratioOf = (rows: number, width = 480): number => Math.max(0.67, Math.round((width / (width + underOf(rows))) * 100) / 100);

/** What a shared board's card carries for its component: 8 KB at most. */
export interface BoardProps {
  size: number;
  /**
   * The moves from the board's first to the one shown and a little past it, as letters (`lettersOf`), along the line
   * shown. A reader's OGS from before the tree draws the board from these alone.
   */
  moves: string;
  move: number;
  /** The marks at the place shown. */
  marks?: Mark[];
  /** Who played the first move, when it was White. */
  first?: Stone;
  /** A handicap's stones. */
  setup?: Setup;
  /** The tree of moves, when the person played variations: the game's own moves, the variations, and the line shown. */
  tree?: { trunk: string; branches: Branch[]; line: string };
  /** The marks at the other places of the tree, by place (`keyOf`). */
  marked?: Record<string, Mark[]>;
}

/** What a card's props carry of a line's moves: up to the move shown and 40 past it (2 bytes a move). */
const PAST = 40;
/** The most bytes of a card's props that the tree and its marks may take: a card holds 8 KB, and its other values are small. */
const ROOM = 6000;

/**
 * The props of the board at `spot` of `tree`: the line shown as plain moves, then the tree itself and the marks of its
 * other places while they fit a card, the variations that lead to the place shown first.
 */
export function boardProps(size: number, tree: Tree, spot: Spot, marks: Record<string, Mark[]>, setup?: Setup): BoardProps {
  const line: Move[] = movesOf(tree, spot.line);
  const here = marks[keyOf(spot)] ?? [];
  const props: BoardProps = {
    size,
    moves: lettersOf(line.slice(0, spot.move + PAST)),
    move: spot.move,
    ...(here.length ? { marks: [...here] } : {}),
    ...(tree.first === "w" ? { first: tree.first } : {}),
    ...(setup ? { setup } : {}),
  };
  if (tree.branches.length === 0) return props;
  // The variations that lead to the place shown always travel; the others while the card has room for them.
  const chain = chainOf(tree, spot.line);
  const others = tree.branches.filter((b) => !chain.includes(b));
  const kept: Branch[] = [...chain];
  const most = Math.max(spot.move, ...tree.branches.map((b) => b.at)) + PAST;
  const trunk = lettersOf(tree.trunk.slice(0, most));
  let bytes = trunk.length + JSON.stringify(kept).length;
  for (const b of others) {
    const more = JSON.stringify(b).length + 1;
    // A variation needs the one that it leaves.
    if (bytes + more > ROOM || (b.parent !== "" && !kept.some((k) => k.id === b.parent))) continue;
    kept.push(b);
    bytes += more;
  }
  const lines = new Set(["", ...kept.map((b) => b.id)]);
  const marked: Record<string, Mark[]> = {};
  for (const [key, list] of Object.entries(marks)) {
    const at = key.includes(":") ? key.split(":")[0]! : "";
    const more = JSON.stringify(list).length + key.length + 4;
    if (key === keyOf(spot) || list.length === 0 || !lines.has(at) || bytes + more > ROOM) continue;
    marked[key] = list;
    bytes += more;
  }
  return { ...props, tree: { trunk, branches: kept, line: spot.line }, ...(Object.keys(marked).length ? { marked } : {}) };
}

/** The tree that a card carries, or the one line of a card from before the tree. */
export function treeOf(board: BoardProps): { tree: Tree; spot: Spot } {
  const first: Stone = board.first === "w" ? "w" : "b";
  const text = board.tree?.trunk ?? board.moves;
  const trunk: Move[] = [];
  for (let i = 0; i + 1 < text.length; i += 2) {
    const pair = text.slice(i, i + 2);
    const colour: Stone = i % 4 === 0 ? first : first === "b" ? "w" : "b";
    trunk.push(pair === "tt" ? { colour } : { colour, at: { x: pair.charCodeAt(0) - 97, y: pair.charCodeAt(1) - 97 } });
  }
  return { tree: { trunk, branches: board.tree?.branches ?? [], first }, spot: { line: board.tree?.line ?? "", move: board.move } };
}
