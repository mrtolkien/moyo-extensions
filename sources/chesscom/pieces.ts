// The twelve pieces as chess players know them from Wikipedia and from Lichess, each as a few outlines in a square of 45.
// They are Colin M.L. Burnett's drawings (https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces/Standard_transparent),
// which their author gives under the BSD licence, among others: its words are in `PIECES-LICENSE.txt` beside this file,
// and here once more, since the built code must carry them.
/*!
The drawings of the chess pieces:
Copyright (c) 2006, Colin M.L. Burnett
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the
following conditions are met:

* Redistributions of source code must retain the above copyright notice, this list of conditions and the following
  disclaimer.
* Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following
  disclaimer in the documentation and/or other materials provided with the distribution.
* Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products
  derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES,
INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/
import { Path2D } from "nsh";
import type { Piece } from "./chess";

/** One outline: its path, its fill and its line (none for no colour), the line's ends and joins, and how far down it stands. */
interface Part {
  d: string;
  fill?: string;
  line?: string;
  width?: number;
  butt?: boolean;
  miter?: boolean;
}

const K = "#000000";
const W = "#ffffff";

const KNIGHT = "M22 10C32.5 11 38.5 18 38 39L15 39C15 30 25 32.5 23 18";
const KNIGHT_HEAD = "M24 18C24.38 20.91 18.45 25.37 16 27C13 29 13.18 31.34 11 31C9.958 30.06 12.41 27.96 11 28C10 28 11.19 29.23 10 30C9 30 5.997 31 6 26C6 24 12 14 12 14C12 14 13.89 12.1 14 10.5C13.27 9.506 13.5 8.5 13.5 7.5C14.5 6.5 16.5 10 16.5 10L18.5 10C18.5 10 19.28 8.008 21 7C22 7 22 10 22 10";
const KNIGHT_EYES = "M9.5 25.5A0.5 0.5 0 1 1 8.5 25.5A0.5 0.5 0 1 1 9.5 25.5zM14.933 15.75A0.5 1.5 30 1 1 14.067 15.25A0.5 1.5 30 1 1 14.933 15.75z";
const KNIGHT_MANE = "M24.55 10.4L24.1 11.85L24.6 12C27.75 13 30.25 14.49 32.5 18.75C34.75 23.01 35.75 29.06 35.25 39L35.2 39.5L37.45 39.5L37.5 39C38 28.94 36.62 22.15 34.25 17.66C31.88 13.17 28.46 11.02 25.06 10.5L24.55 10.4z";
const PAWN = "M22.5 9C20.29 9 18.5 10.79 18.5 13C18.5 13.89 18.79 14.71 19.28 15.38C17.33 16.5 16 18.59 16 21C16 23.03 16.94 24.84 18.41 26.03C15.41 27.09 11 31.58 11 39.5L34 39.5C34 31.58 29.59 27.09 26.59 26.03C28.06 24.84 29 23.03 29 21C29 18.59 27.67 16.5 25.72 15.38C26.21 14.71 26.5 13.89 26.5 13C26.5 10.79 24.71 9 22.5 9z";
const BISHOP_FOOT = "M9 36C12.39 35.03 19.11 36.43 22.5 34C25.89 36.43 32.61 35.03 36 36C36 36 37.65 36.54 39 38C38.32 38.97 37.35 38.99 36 38.5C32.61 37.53 25.89 38.96 22.5 37.5C19.11 38.96 12.39 37.53 9 38.5C7.65 38.99 6.68 38.97 6 38C7.35 36.54 9 36 9 36z";
const BISHOP_BODY = "M15 32C17.5 34.5 27.5 34.5 30 32C30.5 30.5 30 30 30 30C30 27.5 27.5 26 27.5 26C33 24.5 33.5 14.5 22.5 10.5C11.5 14.5 12 24.5 17.5 26C17.5 26 15 27.5 15 30C15 30 14.5 30.5 15 32z";
const BISHOP_TOP = "M25 8A2.5 2.5 0 1 1 20 8A2.5 2.5 0 1 1 25 8z";
const BISHOP_LINES = "M17.5 26L27.5 26M15 30L30 30M22.5 15.5L22.5 20.5M20 18L25 18";
const QUEEN_BALLS = [[6, 12], [14, 9], [22.5, 8], [31, 9], [39, 12]].map(([x, y]) => `M${x! - 2} ${y}A2 2 0 1 1 ${x! + 2} ${y}A2 2 0 1 1 ${x! - 2} ${y}z`).join("");
const QUEEN_CROWN = "M9 26C17.5 24.5 30 24.5 36 26L38.5 13.5L31 25L30.7 10.9L25.5 24.5L22.5 10L19.5 24.5L14.3 10.9L14 25L6.5 13.5L9 26z";
const QUEEN_BODY = "M9 26C9 28 10.5 28 11.5 30C12.5 31.5 12.5 31 12 33.5C10.5 34.5 11 36 11 36C9.5 37.5 11 38.5 11 38.5C17.5 39.5 27.5 39.5 34 38.5C34 38.5 35.5 37.5 34 36C34 36 34.5 34.5 33 33.5C32.5 31 32.5 31.5 33.5 30C34.5 28 36 28 36 26C27.5 24.5 17.5 24.5 9 26z";
const KING_BODY = "M12.5 37C18 40.5 27 40.5 32.5 37L32.5 30C32.5 30 41.5 25.5 38.5 19.5C34.5 13 25 16 22.5 23.5L22.5 27L22.5 23.5C20 16 10.5 13 6.5 19.5C3.5 25.5 12.5 30 12.5 30L12.5 37";
const KING_HEAD = "M22.5 25C22.5 25 27 17.5 25.5 14.5C25.5 14.5 24.5 12 22.5 12C20.5 12 19.5 14.5 19.5 14.5C18 17.5 22.5 25 22.5 25";
const KING_BELT = "M12.5 30C18 27 27 27 32.5 30M12.5 33.5C18 30.5 27 30.5 32.5 33.5M12.5 37C18 34 27 34 32.5 37";
const KING_CROSS = "M22.5 11.63L22.5 6M20 8L25 8";

const DRAWN: Record<string, { down?: number; parts: Part[] }> = {
  P: { parts: [{ d: PAWN, fill: W, line: K, miter: true }] },
  p: { parts: [{ d: PAWN, fill: K, line: K, miter: true }] },
  N: { down: 0.3, parts: [{ d: KNIGHT, fill: W, line: K }, { d: KNIGHT_HEAD, fill: W, line: K }, { d: KNIGHT_EYES, fill: K, line: K }] },
  n: { down: 0.3, parts: [{ d: KNIGHT, fill: K, line: K }, { d: KNIGHT_HEAD, fill: K, line: K }, { d: KNIGHT_EYES, fill: W, line: W }, { d: KNIGHT_MANE, fill: W }] },
  B: { down: 0.6, parts: [{ d: BISHOP_FOOT, fill: W, line: K, butt: true }, { d: BISHOP_BODY, fill: W, line: K, butt: true }, { d: BISHOP_TOP, fill: W, line: K, butt: true }, { d: BISHOP_LINES, line: K, miter: true }] },
  b: { down: 0.6, parts: [{ d: BISHOP_FOOT, fill: K, line: K, butt: true }, { d: BISHOP_BODY, fill: K, line: K, butt: true }, { d: BISHOP_TOP, fill: K, line: K, butt: true }, { d: BISHOP_LINES, line: W, miter: true }] },
  R: {
    down: 0.3,
    parts: [
      { d: "M9 39L36 39L36 36L9 36L9 39z", fill: W, line: K, butt: true },
      { d: "M12 36L12 32L33 32L33 36L12 36z", fill: W, line: K, butt: true },
      { d: "M11 14L11 9L15 9L15 11L20 11L20 9L25 9L25 11L30 11L30 9L34 9L34 14", fill: W, line: K, butt: true },
      { d: "M34 14L31 17L14 17L11 14", fill: W, line: K },
      { d: "M31 17L31 29.5L14 29.5L14 17", fill: W, line: K, butt: true, miter: true },
      { d: "M31 29.5L32.5 32L12.5 32L14 29.5", fill: W, line: K },
      { d: "M11 14L34 14", line: K, miter: true },
    ],
  },
  r: {
    down: 0.3,
    parts: [
      { d: "M9 39L36 39L36 36L9 36L9 39zM12.5 32L14 29.5L31 29.5L32.5 32L12.5 32zM12 36L12 32L33 32L33 36L12 36z", fill: K, line: K, butt: true },
      { d: "M14 29.5L14 16.5L31 16.5L31 29.5L14 29.5z", fill: K, line: K, butt: true, miter: true },
      { d: "M14 16.5L11 14L34 14L31 16.5L14 16.5zM11 14L11 9L15 9L15 11L20 11L20 9L25 9L25 11L30 11L30 9L34 9L34 14L11 14z", fill: K, line: K, butt: true },
      { d: "M12 35.5L33 35.5M13 31.5L32 31.5M14 29.5L31 29.5M14 16.5L31 16.5M11 14L34 14", line: W, width: 1, miter: true },
    ],
  },
  Q: { parts: [{ d: QUEEN_CROWN, fill: W, line: K }, { d: QUEEN_BODY, fill: W, line: K }, { d: "M11.5 30C15 29 30 29 33.5 30M12 33.5C18 32.5 27 32.5 33 33.5", line: K }, { d: QUEEN_BALLS, fill: W, line: K }] },
  q: {
    parts: [
      { d: QUEEN_CROWN, fill: K, line: K, butt: true },
      { d: QUEEN_BODY, fill: K, line: K },
      { d: QUEEN_BALLS, fill: K, line: K },
      { d: "M11 38.5A35 35 1 0 0 34 38.5", line: K, butt: true },
      { d: "M11 29A35 35 1 0 1 34 29M12.5 31.5L32.5 31.5M11.5 34.5A35 35 1 0 0 33.5 34.5M10.5 37.5A35 35 1 0 0 34.5 37.5", line: W },
    ],
  },
  K: { parts: [{ d: KING_CROSS, line: K, miter: true }, { d: KING_HEAD, fill: W, line: K, butt: true, miter: true }, { d: KING_BODY, fill: W, line: K }, { d: KING_BELT, line: K }] },
  k: {
    parts: [
      { d: KING_CROSS, line: K, miter: true },
      { d: KING_HEAD, fill: K, line: K, butt: true, miter: true },
      { d: KING_BODY, fill: K, line: K },
      { d: "M32 29.5C32 29.5 40.5 25.5 38.03 19.85C34.15 14 25 18 22.5 24.5L22.5 26.6L22.5 24.5C20 18 10.85 14 6.97 19.85C4.5 25.5 13 29.5 13 29.5", line: W },
      { d: KING_BELT, line: W },
    ],
  },
};

/** The context that a canvas on screen and an offscreen one both draw with. */
export type Context = Parameters<NonNullable<Parameters<typeof import("nsh").Canvas>[0]["draw"]>>[0];

/** Each outline read once, at its first drawing: the platform reads it natively. */
const read = new Map<string, Path2D>();
const pathOf = (d: string): Path2D => {
  let path = read.get(d);
  if (!path) read.set(d, (path = new Path2D(d)));
  return path;
};

/** Draws `piece` in the square of `side` points whose top left corner is at `x`, `y`. */
export function drawPiece(cx: Context, piece: Piece, x: number, y: number, side: number): void {
  const drawn = DRAWN[piece];
  if (!drawn) return;
  cx.save();
  cx.translate(x, y + (side * (drawn.down ?? 0)) / 45);
  cx.scale(side / 45, side / 45);
  for (const part of drawn.parts) {
    const path = pathOf(part.d);
    if (part.fill) {
      cx.fillStyle = part.fill;
      cx.fill(path);
    }
    if (part.line) {
      cx.strokeStyle = part.line;
      cx.lineWidth = part.width ?? 1.5;
      cx.lineCap = part.butt ? "butt" : "round";
      cx.lineJoin = part.miter ? "miter" : "round";
      cx.stroke(path);
    }
  }
  cx.restore();
}
