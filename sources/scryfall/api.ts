// What Scryfall gives of a Magic card, from the address of its page (`https://scryfall.com/card/<set>/<number>/<name>`): its
// name, its cost, its type, its rules text, its power and toughness, the address of its normal picture, and the printing's
// set, prices and legality in the main formats. The writer's device asks Scryfall's API as they write: a reader's device
// asks nothing.
import { FORMATS, type Format, type Legality, type Prices, type Printing } from "./facts";

/**
 * The values that the card's component draws: what Scryfall's API gave, 8 KB at most once written as JSON (a long card is
 * under 2 KB). A card sent by a version before 1.3 has no `printing`, `prices` or `legal`: its component shows the rules text
 * alone.
 */
export interface Card {
  name: string;
  /** The cost, in Scryfall's symbols: `{1}{U}{U}{U}`. */
  mana: string;
  type: string;
  /** The rules text, a line for each paragraph, without its reminder text in parentheses. */
  text: string;
  /** A creature's power and toughness, `7/7`, or a planeswalker's loyalty. */
  pt?: string;
  printing?: Printing;
  prices?: Prices;
  /** The card's standing in each format of `FORMATS` that Scryfall names. */
  legal?: Partial<Record<Format, Legality>>;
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

/** What Scryfall's API answers for a card: its first face's fields, its faces, and the printing's own fields. */
export type Answer = Face & {
  card_faces?: Face[];
  set?: string;
  set_name?: string;
  collector_number?: string;
  rarity?: string;
  released_at?: string;
  prices?: { usd?: string | null; usd_foil?: string | null; eur?: string | null; tix?: string | null };
  legalities?: Record<string, string>;
};

const LEGALITIES: readonly string[] = ["legal", "not_legal", "banned", "restricted"];

/** The printing, its prices of the day `on` (only those that Scryfall gives) and its legality in `FORMATS`, from an answer. */
export function factsOfAnswer(answer: Answer, on: string): Pick<Card, "printing" | "prices" | "legal"> {
  const printing: Printing | undefined =
    answer.set_name && answer.set && answer.collector_number
      ? { set: answer.set_name, code: answer.set, number: answer.collector_number, rarity: answer.rarity ?? "", ...(answer.released_at ? { released: answer.released_at } : {}) }
      : undefined;
  const p = answer.prices;
  const given = (value: string | null | undefined) => (typeof value === "string" && value !== "" ? value : undefined);
  const amounts = { usd: given(p?.usd), usdFoil: given(p?.usd_foil), eur: given(p?.eur), tix: given(p?.tix) };
  const prices: Prices | undefined = p ? { ...Object.fromEntries(Object.entries(amounts).filter(([, value]) => value !== undefined)), on } : undefined;
  const legal: Partial<Record<Format, Legality>> = {};
  for (const [format] of FORMATS) {
    const standing = answer.legalities?.[format];
    if (standing && LEGALITIES.includes(standing)) legal[format] = standing as Legality;
  }
  return { ...(printing ? { printing } : {}), ...(prices ? { prices } : {}), ...(Object.keys(legal).length > 0 ? { legal } : {}) };
}

/** Today on the writer's device, `2026-12-21`. */
const today = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/** The card that Scryfall's API answered, and its normal picture's address: a card of two faces shows its front. */
export function cardOfAnswer(answer: Answer, on: string = today()): { card: Card; picture?: string } | undefined {
  const face = answer.card_faces?.[0];
  const of = <K extends keyof Face>(key: K): Face[K] => answer[key] ?? face?.[key];
  const name = of("name");
  if (!name) return undefined;
  const power = of("power");
  const toughness = of("toughness");
  const pt = power !== undefined && toughness !== undefined ? `${power}/${toughness}` : of("loyalty");
  return {
    card: { name: face?.name ?? name, mana: of("mana_cost") ?? "", type: of("type_line") ?? "", text: rulesOf(of("oracle_text") ?? ""), ...(pt ? { pt } : {}), ...factsOfAnswer(answer, on) },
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
  const read = cardOfAnswer((await answer.json()) as Answer);
  if (!read) return undefined;
  if (!read.picture) return { card: read.card };
  try {
    const picture = await fetch(read.picture);
    const bytes = picture.ok ? await picture.arrayBuffer() : undefined;
    if (bytes && bytes.byteLength <= MOST_PICTURE) return { card: read.card, picture: `data:image/jpeg;base64,${base64Of(bytes)}` };
  } catch {}
  return { card: read.card };
}
