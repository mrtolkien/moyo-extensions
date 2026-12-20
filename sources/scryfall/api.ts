// What Scryfall gives of a Magic card, from the address of its page (`https://scryfall.com/card/<set>/<number>/<name>`): its
// name, its cost, its type, its rules text, its power and toughness, and the address of its normal picture. The writer's
// device asks Scryfall's API as they write: a reader's device asks nothing.

/** The values that the card's component draws: what Scryfall's API gave, 8 KB at most once written as JSON. */
export interface Card {
  name: string;
  /** The cost, in Scryfall's symbols: `{1}{U}{U}{U}`. */
  mana: string;
  type: string;
  /** The rules text, a line for each paragraph, without its reminder text in parentheses. */
  text: string;
  /** A creature's power and toughness, `7/7`, or a planeswalker's loyalty. */
  pt?: string;
}

/** The set and the collector number that a card's address names, or none for another address of Scryfall's. */
export function cardOfAddress(url: string): { set: string; number: string } | undefined {
  const m = /^https:\/\/scryfall\.com\/card\/([a-z0-9]{2,8})\/([0-9a-z★†-]{1,10})(?:\/|$|\?|#)/i.exec(url);
  return m ? { set: m[1]!.toLowerCase(), number: decodeURIComponent(m[2]!) } : undefined;
}

/** The rules text of a chat's card: each paragraph a line, the reminder text in parentheses left out, and no empty line. */
export const rulesOf = (text: string): string =>
  text
    .split("\n")
    .map((line) => line.replace(/\s*\([^)]*\)/g, "").trim())
    .filter((line) => line !== "")
    .join("\n");

/** One face of a card, as Scryfall's API writes it. */
interface Face {
  name?: string;
  mana_cost?: string;
  type_line?: string;
  oracle_text?: string;
  power?: string;
  toughness?: string;
  loyalty?: string;
  image_uris?: { normal?: string; small?: string };
}

/** The card that Scryfall's API answered, and its normal picture's address: a card of two faces shows its front. */
export function cardOfAnswer(answer: Face & { card_faces?: Face[] }): { card: Card; picture?: string } | undefined {
  const face = answer.card_faces?.[0];
  const of = <K extends keyof Face>(key: K): Face[K] => answer[key] ?? face?.[key];
  const name = of("name");
  if (!name) return undefined;
  const power = of("power");
  const toughness = of("toughness");
  const pt = power !== undefined && toughness !== undefined ? `${power}/${toughness}` : of("loyalty");
  return {
    card: { name: face?.name ?? name, mana: of("mana_cost") ?? "", type: of("type_line") ?? "", text: rulesOf(of("oracle_text") ?? ""), ...(pt ? { pt } : {}) },
    picture: (answer.image_uris ?? face?.image_uris)?.normal,
  };
}

/** The bytes of `buffer` as base64. */
export function base64Of(buffer: ArrayBuffer): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = new Uint8Array(buffer);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += alphabet[(n >> 18) & 63]! + alphabet[(n >> 12) & 63]! + (i + 1 < bytes.length ? alphabet[(n >> 6) & 63]! : "=") + (i + 2 < bytes.length ? alphabet[n & 63]! : "=");
  }
  return out;
}

/** The most bytes of a card's picture, which travels as a file of the message. */
export const MOST_PICTURE = 200 * 1024;

/**
 * The card of the page at `url`, with its normal picture (488 by 680 pixels, a JPEG of about 80 KB) as a `data:` address, or
 * none when the address names no card, or Scryfall does not answer. A picture past 200 KB, or one that does not come, is left
 * out: the card goes without it.
 */
export async function fetchCard(url: string): Promise<{ card: Card; picture?: string } | undefined> {
  const at = cardOfAddress(url);
  if (!at) return undefined;
  const answer = await fetch(`https://api.scryfall.com/cards/${at.set}/${encodeURIComponent(at.number)}`, { headers: { Accept: "application/json" } });
  if (!answer.ok) return undefined;
  const read = cardOfAnswer((await answer.json()) as Face & { card_faces?: Face[] });
  if (!read) return undefined;
  if (!read.picture) return { card: read.card };
  try {
    const picture = await fetch(read.picture);
    const bytes = picture.ok ? await picture.arrayBuffer() : undefined;
    if (bytes && bytes.byteLength <= MOST_PICTURE) return { card: read.card, picture: `data:image/jpeg;base64,${base64Of(bytes)}` };
  } catch {}
  return { card: read.card };
}
