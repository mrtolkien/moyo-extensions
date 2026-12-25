// The look of Lichess's own board: its brown squares, the green over the last move, and the circle that a person draws on
// a square there. A shared board's component imports this file, so it names nothing of the site's address.

export const BOARD = {
  light: "#f0d9b5",
  dark: "#b58863",
  /** Over the two squares of the last move, and over the piece picked up. */
  last: "#9bc70069",
  picked: "#14551e80",
  /** The dot on a square that the picked piece may go to, and the ring on one that it takes. */
  goal: "#14551e80",
} as const;

/** The mark that a press with the tool after the arrow puts on a square, as the site's own board does. */
export const RING: "circle" | "square" = "circle";

/** The colours of a mark, the one that a person starts with first. */
export type Ink = "green" | "red" | "blue" | "yellow";
export const INKS: Ink[] = ["green", "red", "blue", "yellow"];
/** Each colour, on the board, where it stands over light and dark squares, and as the tool's own sign; and a letter's colour on it. */
export const INK: Record<Ink, string> = { green: "#15781b", red: "#a62020", blue: "#0b4bb3", yellow: "#e68f00" };
export const ON_INK: Record<Ink, string> = { green: "#ffffff", red: "#ffffff", blue: "#ffffff", yellow: "#17161b" };
