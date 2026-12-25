// The card of a shared board: what the component draws from (`BoardProps`), made from the tree of moves at the place
// shown. Both the game's pane and the card of a game's link make it (`game.tsx`, `main.tsx`), and the component reads it
// (`board.tsx`): nothing here fetches or keeps anything.
import type { Mark } from "./marks";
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
  /** The position before the first move, as a FEN, when it is not the usual one. */
  setup?: string;
  /** The game's own moves, two letters each (`chess.ts`), up to the place shown and well past it. */
  trunk: string;
  /** The variations that the person played, and the line shown (none for the game itself). */
  branches?: Branch[];
  line?: string;
  move: number;
  /** Black's side at the foot of the board. */
  flipped?: boolean;
  /** The marks, by place (`keyOf`). */
  marks?: Record<string, Mark[]>;
}

/** How many moves a card carries past the last place that it needs, at two bytes each. */
const PAST = 400;
/** The most bytes of a card's props that its variations and marks may take: a card holds 8 KB, and its other values are small. */
const ROOM = 5000;

/** The props of the board at `spot` of `tree`: the variations that lead to the place shown and its marks first, then the others while they fit a card. */
export function boardProps(tree: Tree, spot: Spot, marks: Record<string, Mark[]>, flipped: boolean): BoardProps {
  const chain = chainOf(tree, spot.line);
  const kept: Branch[] = [...chain];
  let bytes = JSON.stringify(kept).length;
  const size = (key: string) => JSON.stringify(marks[key] ?? []).length + key.length + 4;
  const here = keyOf(spot);
  if (marks[here]?.length) bytes += size(here);
  for (const b of tree.branches) {
    const more = JSON.stringify(b).length + 1;
    // A variation needs the one that it leaves.
    if (chain.includes(b) || bytes + more > ROOM || (b.parent !== "" && !kept.some((k) => k.id === b.parent))) continue;
    kept.push(b);
    bytes += more;
  }
  const lines = new Set(["", ...kept.map((b) => b.id)]);
  const shown: Record<string, Mark[]> = marks[here]?.length ? { [here]: marks[here]! } : {};
  for (const [key, list] of Object.entries(marks)) {
    const line = key.includes(":") ? key.split(":")[0]! : "";
    if (key === here || list.length === 0 || !lines.has(line) || bytes + size(key) > ROOM) continue;
    shown[key] = list;
    bytes += size(key);
  }
  const most = Math.max(spot.move, ...kept.map((b) => b.at)) + PAST;
  return {
    ...(tree.setup ? { setup: tree.setup } : {}),
    trunk: tree.trunk.slice(0, most * 2),
    ...(kept.length ? { branches: kept } : {}),
    ...(spot.line ? { line: spot.line } : {}),
    move: spot.move,
    ...(flipped ? { flipped } : {}),
    ...(Object.keys(shown).length ? { marks: shown } : {}),
  };
}

/** The tree that a card carries, and the place it was shared at. */
export function treeOf(board: BoardProps): { tree: Tree; spot: Spot } {
  return { tree: { ...(board.setup ? { setup: board.setup } : {}), trunk: board.trunk ?? "", branches: board.branches ?? [] }, spot: { line: board.line ?? "", move: board.move ?? 0 } };
}

/** Whether every variation of a card can be walked: none leaves itself through its parents, and each leaves its parent at a move that it has. A card made by hand may break this, and `movesOf` would then never end. */
export const sound = (tree: Tree): boolean =>
  tree.branches.every((b) => {
    const seen = new Set<string>();
    for (let one: Branch | undefined = b; one; one = tree.branches.find((o) => o.id === one!.parent)) {
      if (seen.has(one.id)) return false;
      seen.add(one.id);
    }
    return typeof b.moves === "string" && Number.isInteger(b.at) && b.at >= 0 && movesOf(tree, b.parent).length >= b.at * 2;
  });
