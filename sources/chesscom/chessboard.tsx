// The board, drawn: the squares in the site's colours (`theme.ts`), the last move, a king in check, the pieces (`pieces.ts`),
// where a picked piece may go, and the marks that a person put. One drawing serves the game's pane, the shared board, the
// small board of the games' list, and the still picture that a shared card carries (`stillOf`).
import { Canvas, OffscreenCanvas } from "nsh";
import { checked, fileOf, type Position, rankOf, readFen } from "./chess";
import type { Mark } from "./marks";
import { type Context, drawPiece } from "./pieces";
import { BOARD, INK, INKS, ON_INK } from "./theme";

/** What a board shows beside its position. */
export interface Shown {
  /** Black's side at the foot of the board. */
  flipped?: boolean;
  marks?: readonly Mark[];
  /** The square of the piece picked up, or where an arrow starts, and the squares that the piece may go to. */
  picked?: number;
  goals?: readonly number[];
  /** A piece under the person's finger or pointer: the square that it left, and where it is, in points. */
  held?: { from: number; x: number; y: number };
  /** A small board of a list: no letters and numbers at its sides. */
  small?: boolean;
}

/** The square under a point of a board `side` points wide, or none outside it. */
export function squareAt(x: number, y: number, side: number, flipped = false): number | undefined {
  const column = Math.floor((x / side) * 8);
  const row = Math.floor((y / side) * 8);
  if (column < 0 || row < 0 || column > 7 || row > 7) return undefined;
  return flipped ? row * 8 + 7 - column : (7 - row) * 8 + column;
}

/** The column and the row that a square is drawn at, from the top left. */
export const placeOn = (square: number, flipped = false): { column: number; row: number } =>
  flipped ? { column: 7 - fileOf(square), row: rankOf(square) } : { column: fileOf(square), row: 7 - rankOf(square) };

function drawArrow(cx: Context, x0: number, y0: number, x1: number, y1: number, s: number): void {
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length === 0) return;
  const ux = (x1 - x0) / length;
  const uy = (y1 - y0) / length;
  const half = s * 0.085;
  const head = s * 0.42;
  const wide = s * 0.23;
  const start = s * 0.3;
  const neck = length - head;
  // One outline, so that the arrow's see-through colour is even where the head meets the shaft.
  const point = (along: number, aside: number): [number, number] => [x0 + ux * along - uy * aside, y0 + uy * along + ux * aside];
  cx.beginPath();
  cx.moveTo(...point(start, half));
  cx.lineTo(...point(neck, half));
  cx.lineTo(...point(neck, wide));
  cx.lineTo(...point(length, 0));
  cx.lineTo(...point(neck, -wide));
  cx.lineTo(...point(neck, -half));
  cx.lineTo(...point(start, -half));
  cx.closePath();
  cx.fill();
}

/** The smallest square, in points, with room for a letter beside its piece. */
const LETTERED = 40;

/** Draws the board `p` in a square of `width` points. */
export function drawBoard(cx: Context, width: number, p: Position, shown: Shown = {}): void {
  const { flipped = false, marks = [], picked, goals = [], held, small = false } = shown;
  const s = width / 8;
  const corner = (square: number) => {
    const { column, row } = placeOn(square, flipped);
    return { x: column * s, y: row * s };
  };
  const cover = (square: number, colour: string) => {
    const { x, y } = corner(square);
    cx.fillStyle = colour;
    cx.fillRect(x, y, s, s);
  };
  cx.fillStyle = BOARD.light;
  cx.fillRect(0, 0, width, width);
  cx.fillStyle = BOARD.dark;
  for (let i = 0; i < 64; i++) if ((fileOf(i) + rankOf(i)) % 2 === 1) cx.fillRect(fileOf(i) * s, rankOf(i) * s, s, s);
  if (p.last) for (const square of new Set([p.last.from, p.last.to])) if (square !== picked) cover(square, BOARD.last);
  if (picked !== undefined) cover(picked, BOARD.picked);
  if (!small) {
    const king = checked(p);
    if (king !== undefined) {
      const { x, y } = corner(king);
      const red = cx.createRadialGradient(x + s / 2, y + s / 2, 0, x + s / 2, y + s / 2, s * 0.62);
      red.addColorStop(0, "#ff1010");
      red.addColorStop(0.4, "#e70000d0");
      red.addColorStop(1, "#a9000000");
      cx.fillStyle = red;
      cx.fillRect(x, y, s, s);
    }
    // The letters and the numbers stand inside the squares of two sides, each in the colour of the other squares. On small
    // squares they would run into the pieces.
    cx.font = `600 ${Math.max(8, Math.round(s * 0.16))}px sans-serif`;
    for (let i = 0; i < 8 && s >= LETTERED; i++) {
      // The corner between the two sides is dark or light with every second square from it, along both.
      cx.fillStyle = i % 2 === 0 ? BOARD.light : BOARD.dark;
      cx.textAlign = "left";
      cx.textBaseline = "alphabetic";
      cx.fillText("abcdefgh"[flipped ? 7 - i : i]!, i * s + s * 0.035, width - s * 0.045);
      cx.textAlign = "right";
      cx.textBaseline = "top";
      cx.fillText(String(flipped ? i + 1 : 8 - i), width - s * 0.035, i * s + s * 0.045);
    }
  }
  for (const mark of marks) {
    if (mark.kind !== "square") continue;
    cx.globalAlpha = 0.72;
    cover(mark.at, INK[mark.ink ?? INKS[0]!]);
    cx.globalAlpha = 1;
  }
  for (let i = 0; i < 64; i++) {
    const piece = p.board[i];
    if (!piece) continue;
    const { x, y } = corner(i);
    // The piece in the hand leaves a faint one on its square.
    if (held?.from === i) cx.globalAlpha = 0.3;
    drawPiece(cx, piece, x, y, s);
    cx.globalAlpha = 1;
  }
  for (const goal of goals) {
    const { x, y } = corner(goal);
    cx.beginPath();
    if (p.board[goal]) {
      cx.lineWidth = s * 0.08;
      cx.strokeStyle = BOARD.goal;
      cx.arc(x + s / 2, y + s / 2, s * 0.45, 0, Math.PI * 2);
      cx.stroke();
    } else {
      cx.fillStyle = BOARD.goal;
      cx.arc(x + s / 2, y + s / 2, s * 0.15, 0, Math.PI * 2);
      cx.fill();
    }
  }
  for (const mark of marks) {
    if (mark.kind === "square") continue;
    const { x, y } = corner(mark.at);
    const ink = INK[mark.ink ?? INKS[0]!];
    cx.fillStyle = ink;
    cx.strokeStyle = ink;
    if (mark.kind === "circle") {
      cx.globalAlpha = 0.85;
      cx.lineWidth = Math.max(2, s * 0.07);
      cx.beginPath();
      cx.arc(x + s / 2, y + s / 2, s * 0.45, 0, Math.PI * 2);
      cx.stroke();
    } else if (mark.kind === "arrow") {
      const to = corner(mark.to);
      cx.globalAlpha = 0.78;
      drawArrow(cx, x + s / 2, y + s / 2, to.x + s / 2, to.y + s / 2, s);
    } else {
      // A letter stands on a disc at its square's corner, so that it reads over a piece too.
      const r = Math.max(7, s * 0.19);
      cx.beginPath();
      cx.arc(x + s - r - 1, y + r + 1, r, 0, Math.PI * 2);
      cx.fill();
      cx.fillStyle = ON_INK[mark.ink ?? INKS[0]!];
      cx.font = `700 ${Math.round(r * 1.3)}px sans-serif`;
      cx.textAlign = "center";
      cx.textBaseline = "middle";
      cx.fillText("text" in mark ? mark.text : "", x + s - r - 1, y + r + 1.5);
    }
    cx.globalAlpha = 1;
  }
  const inHand = held && p.board[held.from];
  if (held && inHand) drawPiece(cx, inHand, held.x - s * 0.6, held.y - s * 0.6, s * 1.2);
}

export function Board(props: Shown & { position: Position; name: string }) {
  return (
    <Canvas
      accessibilityLabel={props.name}
      style={{ width: "100%", aspectRatio: 1, borderRadius: props.small ? 6 : 8, overflow: "hidden" }}
      draw={(cx, { width }) =>
        drawBoard(cx, width, props.position, { flipped: props.flipped, marks: props.marks, picked: props.picked, goals: props.goals, held: props.held, small: props.small })
      }
    />
  );
}

/** The small board of a list, from the pieces alone (`rowsOf`) and the last move. */
export const finalOf = (rows: string, last?: Position["last"]): Position => ({ ...readFen(rows), ...(last ? { last } : {}) });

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
export async function stillOf(p: Position, shown: Shown = {}): Promise<string | undefined> {
  try {
    const canvas = new OffscreenCanvas(STILL, STILL);
    drawBoard(canvas.getContext("2d"), STILL, p, shown);
    const blob = await canvas.convertToBlob({ scale: 1 });
    return `data:image/png;base64,${base64(new Uint8Array(await blob.arrayBuffer()))}`;
  } catch {
    return undefined;
  }
}
