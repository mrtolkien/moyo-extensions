// The tree of a game's moves, drawn: the game's moves in a row by their names, White's on light and Black's on dark, the
// number of each move over White's, and each variation on a row of its own under the move that it leaves, joined to it by
// a line. The place shown stands on the theme's accent, and the moves that are not on the way to it are dimmed. It shows
// the moves around the place shown, which stays in view as the person steps; a press on a move goes to it.
import { Canvas } from "nsh";
import { look } from "moyo/kit";
import { namesOf, replay } from "./chess";
import { CELL, HEAD, layout, movesOf, onWay, ROW, ROWS, type Spot, type Tree, treeHeight } from "./tree";

/** The first column and the first row in view, for a tree `width` points wide that shows `spot`: the place shown is near its middle. */
function window(width: number, rows: number, row: number, spot: Spot, last: number): { column: number; top: number } {
  const across = Math.max(1, Math.floor(width / CELL));
  const column = Math.max(0, Math.min(Math.max(0, last + 1 - across), spot.move - Math.floor(across / 2)));
  const top = Math.max(0, Math.min(Math.max(0, rows - ROWS), row - 1));
  return { column, top };
}

export function TreeView(props: { tree: Tree; spot: Spot; onGo: (spot: Spot) => void }) {
  const L = look();
  let width = 0;
  const drawn = () => layout(props.tree);
  const rowOf = (spot: Spot) => drawn().nodes.find((n) => n.line === spot.line && n.move === spot.move)?.row ?? 0;
  const last = () => drawn().nodes.reduce((most, n) => Math.max(most, n.move), 0);
  return (
    <Canvas
      accessibilityLabel={`The tree of the moves, at move ${props.spot.move}`}
      onLayout={(e) => {
        width = e.bounds.size.width;
      }}
      onPress={(e: { position: { x: number; y: number } }) => {
        if (width <= 0) return;
        const { nodes, rows } = drawn();
        const at = window(width, rows, rowOf(props.spot), props.spot, last());
        const move = Math.floor(e.position.x / CELL) + at.column;
        const row = Math.max(0, Math.floor((e.position.y - HEAD) / ROW)) + at.top;
        if (move === 0 && row === 0) return props.onGo({ line: "", move: 0 });
        const hit = nodes.find((n) => n.move === move && n.row === row);
        if (hit) props.onGo({ line: hit.line, move: hit.move });
      }}
      style={{ width: "100%", height: treeHeight(drawn().rows) }}
      draw={(cx, size) => {
        const { nodes, links, rows } = drawn();
        const { tree, spot } = props;
        const at = window(size.width, rows, rowOf(spot), spot, last());
        const x = (move: number) => (move - at.column) * CELL + CELL / 2;
        const y = (row: number) => (row - at.top) * ROW + HEAD + ROW / 2;
        const inView = (row: number) => row >= at.top && row < at.top + ROWS;
        const c = L.c();
        const first = replay(tree.setup, "", 0);
        /** Whether the move `move` is White's, and its number: the same for every line, since each leaves another at a move. */
        const white = (move: number) => (move % 2 === 1) === (first.turn === "w");
        const number = (move: number) => first.number + Math.floor((move - (first.turn === "w" ? 1 : 0)) / 2);
        // The lines first: each row's own, from its first move to its last, and each variation's start.
        cx.lineWidth = 1.5;
        cx.strokeStyle = c.inkFaint;
        for (let row = at.top; row < Math.min(rows, at.top + ROWS); row++) {
          const on = nodes.filter((n) => n.row === row);
          if (on.length === 0) continue;
          cx.beginPath();
          cx.moveTo(x(row === 0 ? 0 : on[0]!.move), y(row));
          cx.lineTo(x(on[on.length - 1]!.move), y(row));
          cx.stroke();
        }
        for (const link of links) {
          // A variation on a row that is not in view has no line into the dark.
          if (!inView(link.to.row) || link.from.row < at.top) continue;
          cx.beginPath();
          cx.moveTo(x(link.from.move), y(link.from.row));
          cx.bezierCurveTo(x(link.from.move) + CELL * 0.5, y(link.from.row), x(link.from.move) + CELL * 0.2, y(link.to.row), x(link.to.move), y(link.to.row));
          cx.stroke();
        }
        // The board before the first move: a small point.
        if (at.column === 0 && at.top === 0) {
          cx.beginPath();
          cx.arc(x(0), y(0), spot.move === 0 ? 8 : 5, 0, Math.PI * 2);
          cx.fillStyle = spot.move === 0 ? c.accent : c.inkFaint;
          cx.fill();
        }
        cx.textAlign = "center";
        cx.textBaseline = "middle";
        cx.font = "600 11px sans-serif";
        cx.fillStyle = c.inkQuiet;
        const across = Math.ceil(size.width / CELL);
        for (let move = Math.max(1, at.column); move <= Math.min(last(), at.column + across); move++) if (white(move) || move === 1) cx.fillText(`${number(move)}.`, x(move), HEAD / 2 + 2);
        for (const n of nodes) {
          const px = x(n.move);
          if (!inView(n.row) || px < -CELL || px > size.width + CELL) continue;
          const here = n.line === spot.line && n.move === spot.move;
          const name = namesOf(tree.setup, movesOf(tree, n.line))[n.move - 1] ?? "?";
          const w = CELL - 5;
          const h = ROW - 9;
          cx.beginPath();
          cx.roundRect(px - w / 2, y(n.row) - h / 2, w, h, 7);
          // The pane's own ground first, so that a dimmed move hides the line behind it.
          cx.fillStyle = c.well;
          cx.fill();
          cx.globalAlpha = here || onWay(tree, spot, n.line, n.move) ? 1 : 0.45;
          cx.fillStyle = here ? c.accent : white(n.move) ? "#f4f1ea" : "#2b2a30";
          cx.fill();
          cx.strokeStyle = here ? c.accent : white(n.move) ? "#b9b3a5" : "#55535c";
          cx.lineWidth = 1;
          cx.stroke();
          cx.fillStyle = here ? c.onAccent : white(n.move) ? "#1c1b1f" : "#f4f1ea";
          cx.font = `700 ${name.length > 6 ? 10 : name.length > 5 ? 11 : 12}px sans-serif`;
          cx.fillText(name, px, y(n.row) + 0.5);
          cx.globalAlpha = 1;
        }
      }}
    />
  );
}
