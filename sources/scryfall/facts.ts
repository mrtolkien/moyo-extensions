// A printing's facts beside its rules text: the printing itself (its set, its number, its rarity, its year), its prices on
// Scryfall the day the card was sent, and its legality in the main formats. `api.ts` cuts them from Scryfall's answer, and
// the component `card.tsx` draws them in its views "Prices" and "Legality". This file fetches nothing, so the component may
// carry it to a chat's members.

/** The formats that the view "Legality" lists, in Scryfall's names and in the order that players read them. */
export const FORMATS = [
  ["standard", "Standard"],
  ["pioneer", "Pioneer"],
  ["modern", "Modern"],
  ["legacy", "Legacy"],
  ["vintage", "Vintage"],
  ["commander", "Commander"],
  ["pauper", "Pauper"],
] as const;

export type Format = (typeof FORMATS)[number][0];

/** A card's standing in a format, as Scryfall writes it. */
export type Legality = "legal" | "not_legal" | "banned" | "restricted";

/** The printing of the card at the link: the set's name and code, its collector number, its rarity and its release day. */
export interface Printing {
  set: string;
  code: string;
  number: string;
  rarity: string;
  /** The set's release day, `2023-02-10`. */
  released?: string;
}

/** The prices that Scryfall gave for the printing, as its texts (`"17.11"`), each only when Scryfall gives it. */
export interface Prices {
  usd?: string;
  usdFoil?: string;
  eur?: string;
  tix?: string;
  /** The day that the writer's device read them, `2026-12-21`: Scryfall's prices change each day. */
  on: string;
}

/** An amount as Scryfall writes it, `33768.47`, with its thousands apart: `33,768.47`. */
export const grouped = (amount: string): string => amount.replace(/^\d+/, (whole) => whole.replace(/\B(?=(\d{3})+$)/g, ","));

/** Another set that the card was printed in: its name and code, its year, and its lowest price there when Scryfall gives one. */
export interface Version {
  set: string;
  code: string;
  year?: string;
  /** As a person reads it: `$6.29`, `from €3.95`, `0.13 tix`. */
  price?: string;
}

/** The other sets of a card, newest first: `more` past those carried, and `over` when Scryfall's list went on past its first page. */
export interface Versions {
  sets: Version[];
  more: number;
  over?: boolean;
}

/** Each price of a printing, in the order of the view, with its name and its amount as a person reads it. */
export function priceRows(prices: Prices): { name: string; amount: string }[] {
  const of = (amount: string | undefined, write: (a: string) => string) => (amount ? write(grouped(amount)) : undefined);
  const rows: { name: string; amount: string | undefined }[] = [
    { name: "USD", amount: of(prices.usd, (a) => `$${a}`) },
    { name: "USD foil", amount: of(prices.usdFoil, (a) => `$${a}`) },
    { name: "EUR", amount: of(prices.eur, (a) => `€${a}`) },
    { name: "MTGO", amount: of(prices.tix, (a) => `${a} tix`) },
  ];
  return rows.filter((row): row is { name: string; amount: string } => !!row.amount);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A day of `2026-12-21` as a person reads it, `21 December 2026`; the text as it came when it is not such a day. */
export function dayWords(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  return m && month ? `${Number(m[3])} ${month} ${m[1]}` : day;
}

/** Scryfall's rarity as a person reads it: `mythic` is "Mythic rare". */
export function rarityWords(rarity: string): string {
  if (rarity === "mythic") return "Mythic rare";
  return rarity === "" ? "" : rarity[0]!.toUpperCase() + rarity.slice(1);
}

/** The line under a printing's set: `ONE #196 · Mythic rare · 2023`. */
export function printingLine(p: Printing): string {
  return [`${p.code.toUpperCase()} #${p.number}`, rarityWords(p.rarity), p.released?.slice(0, 4)].filter((part) => !!part).join(" · ");
}

/** A standing as a person reads it. */
export const LEGALITY_WORDS: Record<Legality, string> = { legal: "Legal", not_legal: "Not legal", banned: "Banned", restricted: "Restricted" };
