// What the person studies of a game: the marks and the note at each move, and the variations that they played from its
// moves (`tree.ts`). It is kept with the game, on every device of theirs, in the collection `study`: its text cut into pieces of 24,000 bytes at most as a record
// holds them (a record holds 32 KB of JSON), each piece a whole letter. A save writes a new generation of pieces, then the
// record that names it, then lets the old generation go: a save cut short leaves the study before it whole.
import { records, type Value } from "moyo/kit";
import type { Mark } from "./marks";
import type { Branch } from "./tree";

export interface Study {
  /** The marks at each place, by its name (`keyOf` of `tree.ts`): a move's number in the game, `<line>:<move>` in a variation. */
  marks: Record<string, Mark[]>;
  /** The note at each place. */
  notes: Record<string, string>;
  /** The variations played from the game's moves, and from one another. */
  branches?: Branch[];
}

/** The most bytes of one piece, as JSON in UTF-8. */
export const PIECE = 24_000;

export const emptyStudy = (): Study => ({ marks: {}, notes: {} });

/** The record that names a study's generation and how many pieces it has. */
type Head = { generation: number; pieces: number };

const study = () => records<Value>("study");
const headKey = (game: string) => `${game}/head`;
const pieceKey = (game: string, generation: number, piece: number) => `${game}/g${generation}/${String(piece).padStart(4, "0")}`;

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

/** The study of the game `game`, whole, or an empty one for a game with none. One that does not read throws: its pieces may still be on their way from another device, and an empty study in its place would then replace it. */
export async function loadStudy(game: string): Promise<Study> {
  const head = (await study().get(headKey(game))) as Head | undefined;
  if (!head) return emptyStudy();
  const pieces = await study().list({ from: `${game}/g${head.generation}/`, to: `${game}/g${head.generation}/~` });
  if (pieces.length < head.pieces) throw new Error("A piece of this study is not here yet");
  return JSON.parse(pieces.slice(0, head.pieces).map((p) => String(p.value)).join("")) as Study;
}

/** Keeps the study of the game `game`: a new generation of pieces, the head that names it, then the old pieces go. */
export async function saveStudy(game: string, s: Study): Promise<void> {
  const head = (await study().get(headKey(game))) as Head | undefined;
  const generation = (head?.generation ?? 0) + 1;
  const pieces = piecesOf(JSON.stringify(s));
  for (const [i, piece] of pieces.entries()) await study().put(pieceKey(game, generation, i), piece);
  await study().put(headKey(game), { generation, pieces: pieces.length });
  // What no head names any more: the generation before.
  const all = await study().list({ from: `${game}/`, to: `${game}/~` });
  for (const old of all) {
    if (old.key !== headKey(game) && !old.key.startsWith(`${game}/g${generation}/`)) await study().remove(old.key);
  }
}
