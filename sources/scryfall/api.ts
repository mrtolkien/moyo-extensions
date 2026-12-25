// What Scryfall gives of a Magic card, from the address of its page (`https://scryfall.com/card/<set>/<number>/<name>`): its
// name, its cost, its type, its rules text, its power and toughness, the address of its normal picture, the printing's set,
// prices and legality in the main formats, and the other sets that the card was printed in. The writer's device asks
// Scryfall's API as they write: a reader's device asks nothing.
import { FORMATS, type Format, grouped, type Legality, type Prices, type Printing, type Version, type Versions } from "./facts";

/**
 * The values that the card's component draws: what Scryfall's API gave, 8 KB at most once written as JSON (a long card with
 * eight other sets is under 2 KB). A card sent by a version before 1.3 has no `printing`, `prices`, `legal` or `versions`: its component shows the rules text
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
  /** The other sets that the card was printed in, from a second request: none when it failed. */
  versions?: Versions;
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
  /** Scryfall's search for every printing of the card, newest first. */
  prints_search_uri?: string;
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
 * When the card goes without its picture and its list of printings, in milliseconds from the start of the run. Moyo stops the hidden
 * run after 10 seconds, and a network that loses a new connection never says so: the whole card was lost with its picture
 * (2026-12-25). It counts from the start, since Scryfall's first answer may be slow too.
 */
const PATIENCE = 8000;

/**
 * The card of the page at `url`, with its normal picture (488 by 680 pixels, a JPEG of about 80 KB) as a `data:` address, or
 * none when the address names no card, or Scryfall does not answer. A picture past 200 KB, or one that does not come, is left
 * out: the card goes without it.
 */
export async function fetchCard(url: string): Promise<{ card: Card; picture?: string } | undefined> {
  const at = cardOfAddress(url);
  if (!at) return undefined;
  const late = AbortSignal.timeout(PATIENCE);
  const answer = await fetch(`https://api.scryfall.com/cards/${at.set}/${encodeURIComponent(at.number)}`, { headers: { Accept: "application/json" } });
  if (!answer.ok) return undefined;
  const json = (await answer.json()) as Answer;
  const read = cardOfAnswer(json);
  if (!read) return undefined;
  // The picture and the other printings are asked at once: the hidden run has 10 seconds in all.
  const [picture, versions] = await Promise.all([read.picture ? pictureOf(read.picture, late) : undefined, versionsOf(json, late)]);
  return { card: { ...read.card, ...(versions ? { versions } : {}) }, ...(picture ? { picture } : {}) };
}

/** The picture at `address` as a `data:` address, or none past 200 KB or when it does not come. */
async function pictureOf(address: string, late: AbortSignal): Promise<string | undefined> {
  try {
    const picture = await fetch(address, { signal: late });
    const bytes = picture.ok ? await picture.arrayBuffer() : undefined;
    if (bytes && bytes.byteLength <= MOST_PICTURE) return `data:image/jpeg;base64,${base64Of(bytes)}`;
  } catch {}
  return undefined;
}

/** The sets that the card was printed in, from Scryfall's list of its printings (`prints_search_uri`), or none when it does not answer. */
async function versionsOf(answer: Answer, late: AbortSignal): Promise<Versions | undefined> {
  const search = answer.prints_search_uri;
  if (!search?.startsWith("https://api.scryfall.com/")) return undefined;
  try {
    const found = await fetch(search, { headers: { Accept: "application/json" }, signal: late });
    return found.ok ? versionsOfSearch((await found.json()) as PrintsAnswer, answer.set ?? "") : undefined;
  } catch {
    return undefined;
  }
}

/** One printing in Scryfall's list of a card's printings: the fields that the view "Versions" reads. */
interface Print {
  set?: string;
  set_name?: string;
  released_at?: string;
  rarity?: string;
  prices?: { usd?: string | null; eur?: string | null; tix?: string | null };
}

/** Scryfall's list of a card's printings, newest first: one page of 175 at most, and whether there are more. */
export interface PrintsAnswer {
  data?: Print[];
  has_more?: boolean;
}

/** The most sets that a card carries: about 70 bytes each, so the props stay far under their 8 KB. */
export const MOST_VERSIONS = 8;

/**
 * The sets of a card's printings, newest first, each once, without `own`, the set of the printing that was sent: each with
 * its name, code, year and rarity, and its lowest price in dollars, else in euros, else in tix ("from" when several of its printings
 * have one). `MOST_VERSIONS` at most; `more` counts the others, and `over` says that Scryfall's list went on past its page.
 */
export function versionsOfSearch(answer: PrintsAnswer, own: string): Versions {
  const sets = new Map<string, Print[]>();
  for (const print of answer.data ?? []) {
    if (!print.set || !print.set_name || print.set === own) continue;
    sets.set(print.set, [...(sets.get(print.set) ?? []), print]);
  }
  const all: Version[] = [...sets.entries()].map(([code, prints]) => {
    const first = prints[0]!;
    return { set: first.set_name!, code, ...(first.released_at ? { year: first.released_at.slice(0, 4) } : {}), ...(first.rarity ? { rarity: first.rarity } : {}), ...priceOfPrints(prints) };
  });
  return { sets: all.slice(0, MOST_VERSIONS), more: Math.max(0, all.length - MOST_VERSIONS), ...(answer.has_more ? { over: true } : {}) };
}

/** The lowest price of a set's printings: in dollars when one has it, else in euros, else in tix; "from" when several have one. */
function priceOfPrints(prints: Print[]): { price?: string } {
  for (const [key, write] of [
    ["usd", (a: string) => `$${a}`],
    ["eur", (a: string) => `€${a}`],
    ["tix", (a: string) => `${a} tix`],
  ] as const) {
    const amounts = prints.map((p) => p.prices?.[key]).filter((a): a is string => typeof a === "string" && a !== "" && Number.isFinite(Number(a)));
    if (amounts.length === 0) continue;
    const lowest = amounts.reduce((a, b) => (Number(b) < Number(a) ? b : a));
    return { price: `${amounts.length > 1 ? "from " : ""}${write(grouped(lowest))}` };
  }
  return {};
}
