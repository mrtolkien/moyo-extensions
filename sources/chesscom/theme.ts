// The look of Chess.com's own board: its green squares, the yellow over the last move, and the square that a person marks
// there. A shared board's component imports this file, so it names nothing of the site's address.

export const BOARD = {
  light: "#ebecd0",
  dark: "#739552",
  /** Over the two squares of the last move, and over the piece picked up. */
  last: "#ffff3380",
  picked: "#ffff3380",
  /** The dot on a square that the picked piece may go to, and the ring on one that it takes. */
  goal: "#00000033",
} as const;

/** The mark that a press with the tool after the arrow puts on a square, as the site's own board does. */
export const RING: "circle" | "square" = "square";

/** The colours of a mark, the one that a person starts with first. */
export type Ink = "green" | "red" | "blue" | "yellow";
export const INKS: Ink[] = ["red", "yellow", "green", "blue"];
/** Each colour, on the board, where it stands over light and dark squares, and as the tool's own sign; and a letter's colour on it. */
export const INK: Record<Ink, string> = { red: "#eb4a36", yellow: "#ffaa00", green: "#9fcf3c", blue: "#3b9fd6" };
export const ON_INK: Record<Ink, string> = { red: "#17161b", yellow: "#17161b", green: "#17161b", blue: "#17161b" };
