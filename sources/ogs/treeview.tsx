// The tree of a game's moves, drawn as OGS draws it: the game's moves in a row of numbered stones, and each variation on
// a row of its own under the move that it leaves, joined to it by a line. The place shown stands on the theme's accent,
// and the moves that are not on the way to it are dimmed. It shows the moves around the place shown, which stays in view
// as the person steps; a press on a stone goes to its move.
import { Canvas } from "nsh";
import { look } from "moyo/kit";
import { CELL, layout, onWay, ROW, ROWS, type Spot, type Tree, treeHeight } from "./tree";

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
        const row = Math.floor((e.position.y - 4) / ROW) + at.top;
        if (move === 0 && row === 0) return props.onGo({ line: "", move: 0 });
        const hit = nodes.find((n) => n.move === move && n.row === row);
        if (hit) props.onGo({ line: hit.line, move: hit.move });
      }}
      style={{ width: "100%", height: treeHeight(drawn().rows) }}
      draw={(cx, size) => {
        const { nodes, links, rows } = drawn();
        const spot = props.spot;
        const at = window(size.width, rows, rowOf(spot), spot, last());
        const x = (move: number) => (move - at.column) * CELL + CELL / 2;
        const y = (row: number) => (row - at.top) * ROW + 4 + ROW / 2;
        const r = 13;
        const c = L.c();
        // The lines first: each row's own, from its first move to its last, and each variation's start.
        cx.lineWidth = 1.5;
        cx.strokeStyle = c.inkFaint;
        for (let row = 0; row < rows; row++) {
          const on = nodes.filter((n) => n.row === row);
          if (on.length === 0 || row < at.top || row >= at.top + ROWS) continue;
          const from = row === 0 ? 0 : on[0]!.move;
          cx.beginPath();
          cx.moveTo(x(from), y(row));
          cx.lineTo(x(on[on.length - 1]!.move), y(row));
          cx.stroke();
        }
        for (const link of links) {
          // A variation on a row that is not in view has no line into the dark.
          if (link.to.row < at.top || link.to.row >= at.top + ROWS || link.from.row < at.top) continue;
          cx.beginPath();
          cx.moveTo(x(link.from.move), y(link.from.row));
          cx.bezierCurveTo(x(link.from.move) + CELL * 0.5, y(link.from.row), x(link.from.move) + CELL * 0.5, y(link.to.row), x(link.to.move), y(link.to.row));
          cx.stroke();
        }
        // The place shown stands on the accent.
        const shown = spot.move === 0 ? { move: 0, row: 0 } : nodes.find((n) => n.line === spot.line && n.move === spot.move);
        if (shown) {
          cx.fillStyle = c.accent;
          cx.beginPath();
          cx.roundRect(x(shown.move) - CELL / 2 + 1, y(shown.row) - ROW / 2 + 2, CELL - 2, ROW - 4, 8);
          cx.fill();
        }
        // The board before the first move: a small empty point.
        if (at.column === 0 && at.top === 0) {
          cx.beginPath();
          cx.arc(x(0), y(0), 5, 0, Math.PI * 2);
          cx.fillStyle = c.inkFaint;
          cx.fill();
        }
        cx.textAlign = "center";
        cx.textBaseline = "middle";
        for (const n of nodes) {
          if (n.row < at.top || n.row >= at.top + ROWS) continue;
          const px = x(n.move);
          if (px < -CELL || px > size.width + CELL) continue;
          cx.globalAlpha = onWay(props.tree, spot, n.line, n.move) ? 1 : 0.4;
          const light = cx.createRadialGradient(px - r * 0.35, y(n.row) - r * 0.4, r * 0.05, px, y(n.row), r);
          if (n.colour === "b") {
            light.addColorStop(0, "#5c5a63");
            light.addColorStop(1, "#0b0a0d");
          } else {
            light.addColorStop(0, "#ffffff");
            light.addColorStop(1, "#cfc9bb");
          }
          cx.beginPath();
          cx.arc(px, y(n.row), r, 0, Math.PI * 2);
          cx.fillStyle = light;
          cx.fill();
          cx.fillStyle = n.colour === "b" ? "#f4f1ea" : "#1c1b1f";
          cx.font = `700 ${n.move > 99 ? 10 : 12}px sans-serif`;
          cx.fillText(n.pass ? "·" : String(n.move), px, y(n.row) + 0.5);
        }
        cx.globalAlpha = 1;
      }}
    />
  );
}
