// A game as its own page names it, for the card of its link (`main.tsx`), and what both sites' games are read with.
import { platform } from "nsh";

export interface Linked {
  id: string;
  white: string;
  black: string;
  /** "White won by checkmate", "Draw by repetition", or "" for a game that goes on. */
  result: string;
  clock: string;
  rules?: string;
  opening?: string;
  moves: string;
  setup?: string;
}

/** What a link names: the game, and the move and the side that it opens the board at. */
export interface Link {
  id: string;
  move?: number;
  flipped: boolean;
}

/**
 * What a request says of itself: both sites refuse the names of some HTTP libraries, Android's among them, so the
 * extension gives its own. A browser gives the browser's.
 */
export const HEADERS: Record<string, string> = platform.os === "web" ? {} : { "User-Agent": "chess-games-extension/1.0" };

/** A clock of `base` seconds with `more` seconds a move, as players say it: "3+2", "½+0". */
export function clockOf(base: number, more: number): string {
  const minutes = base / 60;
  const named: Record<number, string> = { 15: "¼", 30: "½", 45: "¾", 90: "1½" };
  return `${named[base] ?? (Number.isInteger(minutes) ? minutes : minutes.toFixed(1))}+${more}`;
}

/** The time for one move of a slow game: "3 days/move". */
export const daysOf = (days: number): string => `${days} day${days === 1 ? "" : "s"}/move`;
