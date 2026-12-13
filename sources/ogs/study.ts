// What the person studies of a game: the marks and the note at each move, and a branch of their own. It is kept with the
// game, on every device of theirs, in the collection `study`: its text cut into pieces of 24,000 bytes at most as a record
// holds them (a record holds 32 KB of JSON), each piece a whole letter. A save writes a new generation of pieces, then the
// record that names it, then lets the old generation go: a save cut short leaves the study before it whole.
import { records, type Value } from "moyo/kit";
import type { Mark } from "./go";

export interface Study {
  /** The marks at each move, by its number. */
  marks: Record<string, Mark[]>;
  /** The note at each move. */
  notes: Record<string, string>;
  /** The person's own moves from a move of the game: its number, and the moves as letters. */
  branch?: { at: number; moves: string };
}

/** The most bytes of one piece, as JSON in UTF-8. */
export const PIECE = 24_000;

export const emptyStudy = (): Study => ({ marks: {}, notes: {} });

/** The record that names a study's generation and how many pieces it has. */
type Head = { generation: number; pieces: number };

const study = () => records<Value>("study");
const headKey = (game: number) => `${game}/head`;
const pieceKey = (game: number, generation: number, piece: number) => `${game}/g${generation}/${String(piece).padStart(4, "0")}`;
/** The keys of the first format, one generation with no head: `<game>/0000`. */
const oldKey = (game: number, piece: number) => `${game}/${String(piece).padStart(4, "0")}`;

const utf8 = new TextEncoder();
/** The bytes that a letter takes in a record: its UTF-8 bytes as a JSON string writes it (a quote takes two). */
const bytesOf = (letter: string) => utf8.encode(JSON.stringify(letter)).length - 2;

/** `text` cut into pieces of `PIECE` bytes at most, between letters: a pair of a surrogate stays whole. */
export function piecesOf(text: string, most = PIECE): string[] {
  const pieces: string[] = [];
  let piece = "";
  let bytes = 0;
  for (const letter of text) {
    const b = bytesOf(letter);
    if (bytes + b > most && piece) {
      pieces.push(piece);
      piece = "";
      bytes = 0;
    }
    piece += letter;
    bytes += b;
  }
  return [...pieces, piece];
}

const read = (text: string): Study => {
  const kept = JSON.parse(text) as Partial<Study>;
  return { marks: kept.marks ?? {}, notes: kept.notes ?? {}, ...(kept.branch ? { branch: kept.branch } : {}) };
};

/** The study of the game `game`, whole, or an empty one. */
export async function loadStudy(game: number): Promise<Study> {
  const head = (await study().get(headKey(game))) as Head | undefined;
  try {
    if (head) {
      const pieces = await study().list({ from: `${game}/g${head.generation}/`, to: `${game}/g${head.generation}/~` });
      return read(pieces.map((p) => String(p.value)).join(""));
    }
    const old = await study().list({ from: oldKey(game, 0), to: oldKey(game, 9999) });
    return old.length ? read(old.map((p) => String(p.value)).join("")) : emptyStudy();
  } catch {
    return emptyStudy();
  }
}

/** Keeps the study of the game `game`: a new generation of pieces, the head that names it, then the old pieces go. */
export async function saveStudy(game: number, s: Study): Promise<void> {
  const head = (await study().get(headKey(game))) as Head | undefined;
  const generation = (head?.generation ?? 0) + 1;
  const pieces = piecesOf(JSON.stringify(s));
  for (const [i, piece] of pieces.entries()) await study().put(pieceKey(game, generation, i), piece);
  await study().put(headKey(game), { generation, pieces: pieces.length });
  // What no head names any more: the generation before, and the first format's pieces.
  const all = await study().list({ from: `${game}/`, to: `${game}/~` });
  for (const old of all) {
    if (old.key !== headKey(game) && !old.key.startsWith(`${game}/g${generation}/`)) await study().remove(old.key);
  }
}
