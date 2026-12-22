// OGS's board, drawn: wood, lines and star points, the stones with their light and their shadow, the last move's ring, and the marks a
// person put (triangle, square, circle, cross, a letter or a number). One drawing serves the game's pane, the shared board,
// the small board of a games list row, and the still picture that a shared card carries (`stillOf`).
import { Canvas, OffscreenCanvas } from "nsh";
import type { Mark, Position } from "./go";

/** The wood, its lines, and the stones' colours: OGS's own board is a light wood, and so is every Go board people know. */
const WOOD = { board: "#dcb468", light: "#e6c27a", deep: "#cfa455", line: "#5a4321", black: "#1c1b1f", white: "#f4f1ea", edge: "#8d7342" } as const;

/** The star points of a board's size. */
const stars = (size: number): number[] => (size === 19 ? [3, 9, 15] : size === 13 ? [3, 6, 9] : size === 9 ? [2, 4, 6] : []);

/** The colour that reads on a point: white on a black stone, black elsewhere. */
const markInk = (p: Position, x: number, y: number) => (p.points[y]![x] === "b" ? WOOD.white : WOOD.black);

/** The 2D context that a canvas on screen and an offscreen one both draw with. */
type Context = Parameters<NonNullable<Parameters<typeof Canvas>[0]["draw"]>>[0];

/** Draws the board `p` with `marks` in a square of `width` points; `small` for a list's row. */
export function drawBoard(cx: Context, width: number, p: Position, marks: readonly Mark[] = [], small = false): void {
  const n = p.size;
  const pad = small ? width / (n * 2) : width / (n + 1);
  const step = (width - pad * 2) / (n - 1);
  const at = (i: number) => pad + i * step;
  if (small) {
    cx.fillStyle = WOOD.board;
  } else {
    // The wood is lighter where the light falls, at the upper left.
    const wood = cx.createLinearGradient(0, 0, width, width);
    wood.addColorStop(0, WOOD.light);
    wood.addColorStop(1, WOOD.deep);
    cx.fillStyle = wood;
  }
  cx.fillRect(0, 0, width, width);
  cx.strokeStyle = WOOD.line;
  cx.lineWidth = small ? 0.5 : 1;
  for (let i = 0; i < n; i++) {
    cx.beginPath();
    cx.moveTo(at(0), at(i));
    cx.lineTo(at(n - 1), at(i));
    cx.moveTo(at(i), at(0));
    cx.lineTo(at(i), at(n - 1));
    cx.stroke();
  }
  cx.fillStyle = WOOD.line;
  for (const a of stars(n)) for (const b of stars(n)) {
    if (n === 9 && (a === 4) !== (b === 4)) continue;
    cx.beginPath();
    cx.arc(at(a), at(b), Math.max(1.5, step * 0.1), 0, Math.PI * 2);
    cx.fill();
  }
  const r = step * 0.48;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const s = p.points[y]![x];
      if (!s) continue;
      if (small) {
        cx.beginPath();
        cx.arc(at(x), at(y), r, 0, Math.PI * 2);
        cx.fillStyle = s === "b" ? WOOD.black : WOOD.white;
        cx.fill();
        if (s === "w") {
          cx.strokeStyle = WOOD.edge;
          cx.lineWidth = 0.5;
          cx.stroke();
        }
        continue;
      }
      // A stone lies on the wood: a soft shadow under it, to the lower right, and its own light from the upper left, as
      // slate and shell show it.
      cx.beginPath();
      cx.arc(at(x) + r * 0.08, at(y) + r * 0.14, r, 0, Math.PI * 2);
      cx.fillStyle = "#3a280a55";
      cx.fill();
      const light = cx.createRadialGradient(at(x) - r * 0.35, at(y) - r * 0.4, r * 0.05, at(x), at(y), r);
      if (s === "b") {
        light.addColorStop(0, "#5c5a63");
        light.addColorStop(0.45, "#26252b");
        light.addColorStop(1, "#0b0a0d");
      } else {
        light.addColorStop(0, "#ffffff");
        light.addColorStop(0.6, "#f2efe8");
        light.addColorStop(1, "#cfc9bb");
      }
      cx.beginPath();
      cx.arc(at(x), at(y), r, 0, Math.PI * 2);
      cx.fillStyle = light;
      cx.fill();
    }
  }
  if (p.last && !small) {
    cx.beginPath();
    cx.arc(at(p.last.x), at(p.last.y), r * 0.45, 0, Math.PI * 2);
    cx.strokeStyle = markInk(p, p.last.x, p.last.y);
    cx.lineWidth = 2;
    cx.stroke();
  }
  for (const m of marks ?? []) {
    const x = at(m.x);
    const y = at(m.y);
    const k = r * 0.55;
    const ink = m.kind === "label" || !p.points[m.y]![m.x] ? "#b3261e" : markInk(p, m.x, m.y);
    cx.strokeStyle = ink;
    cx.fillStyle = ink;
    cx.lineWidth = 2.2;
    cx.beginPath();
    if (m.kind === "triangle") {
      cx.moveTo(x, y - k);
      cx.lineTo(x + k * 0.9, y + k * 0.6);
      cx.lineTo(x - k * 0.9, y + k * 0.6);
      cx.closePath();
      cx.stroke();
    } else if (m.kind === "square") {
      cx.rect(x - k * 0.7, y - k * 0.7, k * 1.4, k * 1.4);
      cx.stroke();
    } else if (m.kind === "circle") {
      cx.arc(x, y, k * 0.8, 0, Math.PI * 2);
      cx.stroke();
    } else if (m.kind === "cross") {
      cx.moveTo(x - k * 0.7, y - k * 0.7);
      cx.lineTo(x + k * 0.7, y + k * 0.7);
      cx.moveTo(x + k * 0.7, y - k * 0.7);
      cx.lineTo(x - k * 0.7, y + k * 0.7);
      cx.stroke();
    } else {
      if (!p.points[m.y]![m.x]) {
        // A letter on an empty point clears the lines under it, as every Go program draws it.
        cx.fillStyle = WOOD.board;
        cx.fillRect(x - k, y - k, k * 2, k * 2);
        cx.fillStyle = ink;
      }
      cx.font = `700 ${Math.round(step * 0.5)}px sans-serif`;
      cx.textAlign = "center";
      cx.textBaseline = "middle";
      cx.fillText("text" in m ? m.text : "", x, y + 1);
    }
  }
}

export function GoBoard(props: { position: Position; marks?: readonly Mark[]; small?: boolean; name?: string }) {
  return (
    <Canvas
      accessibilityLabel={props.name ?? `A Go board of ${props.position.size} by ${props.position.size}`}
      style={{ width: "100%", aspectRatio: 1, borderRadius: props.small ? 6 : 8, overflow: "hidden" }}
      draw={(cx, { width }) => drawBoard(cx, width, props.position, props.marks, props.small)}
    />
  );
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** `bytes` in base64. */
export function base64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += B64[a >> 2]! + B64[((a & 3) << 4) | ((b ?? 0) >> 4)]!;
    out += b === undefined ? "=" : B64[((b & 15) << 2) | ((c ?? 0) >> 6)]!;
    out += c === undefined ? "=" : B64[c & 63]!;
  }
  return out;
}

/** The side of a shared board's still, in pixels: well under a card picture's 200 KB as a PNG. */
const STILL = 360;

/** A still of the board, as a card's picture (`data:image/png;base64,…`): none where the platform draws no offscreen canvas. */
export async function stillOf(p: Position, marks: readonly Mark[] = []): Promise<string | undefined> {
  try {
    const canvas = new OffscreenCanvas(STILL, STILL);
    drawBoard(canvas.getContext("2d"), STILL, p, marks);
    const blob = await canvas.convertToBlob({ scale: 1 });
    return `data:image/png;base64,${base64(new Uint8Array(await blob.arrayBuffer()))}`;
  } catch {
    return undefined;
  }
}
