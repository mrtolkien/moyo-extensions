// The values that the four cards draw, and the words for them. This file fetches nothing, so a component may carry it to a
// chat's members.

import type { Place } from "./pictures";

/** Games won, and games played. */
export type Record2 = [won: number, played: number];

/** A row of the chart of colours: a deck's colours in the order of Magic (`WU`), its win rate, and what stands behind it, such as `13% of decks` or the number of draws. */
export type ColorRow = { colors: string; rate: number; note: string };

/** The players whose games count: everyone, or by the rank that they had in the game. */
export type Rank = "all" | "high" | "mythic";
export const RANKS = ["all", "high", "mythic"] as const;
export const RANK_NAMES: Record<Rank, string> = { all: "All", high: "Diamond+", mythic: "Mythic" };

/** A row of a card's numbers by deck: a deck that cannot pay for the card with its main colours splashes the ones in `splash`. */
export type DeckRow = ColorRow & { splash?: string };

/** What every card of numbers says of its source. */
export type Source = { set: string; format: string; /** The day of the last game, `2026-12-05`. */ to: string };

/** The card of `card_data/details`. */
export type CardStats = Source & {
  name: string;
  mana: string;
  type: string;
  text: string;
  pt?: string;
  /** Its numbers for each group of players; a format with no ranks has `all` alone. */
  ranks: { all: CardNumbers } & Partial<Record<Rank, CardNumbers>>;
};

/** A card's numbers in the games of one group of players. */
export type CardNumbers = {
  /** How many times the card was drawn. */
  draws: number;
  /** The win rate of the games where the card was drawn, or in the opening hand. */
  gih?: number;
  oh?: number;
  gp?: number;
  /** How much more its decks win once it is drawn than when it stays in the library. */
  iwd?: number;
  ata?: number;
  alsa?: number;
  /** Its place by `gih` among the set's cards that were drawn often enough. */
  place?: number;
  of?: number;
  /** How many of the set's cards have each win rate, from the lowest, and the column that holds this card. */
  shape?: number[];
  column?: number;
  /** `gih` in the decks of each colour pair, from the pair that drew it most. */
  pairs: DeckRow[];
};

/** The card of `deck_color_data`. */
export type ColorNumbers = { average: number; games: number; rows: ColorRow[] };
export type ColorStats = Source & { ranks: { all: ColorNumbers } & Partial<Record<Rank, ColorNumbers>> };

/** A card in a list: its name and its cost, whether it is a land, and where its picture is among the card's own. */
export type Named = { n: string; m: string; land?: true; at?: Place };
export type Counted = Named & { count: number };

/** The card of a draft's deck: the played cards and the sideboard, each card once with its count, by cost and then the lands. */
export type Deck = {
  set: string;
  format: string;
  won: number;
  lost: number;
  /** The deck's colours: a capital for a main one, a small letter for a splash. */
  colors: string;
  day?: string;
  cards: Counted[];
  /** Names and costs alone: their pictures would double what the card weighs. */
  side: Counted[];
};

/** The card of one pick: the pack that the player saw, with the places of the cards taken from it, and the cards taken before. */
export type PickSeen = { set: string; pack: number; pick: number; seen: Named[]; took: number[]; before: Named[] };

/** The mana value of a cost: `{2}{W/U}{G}` is 4, and an `{X}` is none. */
export const valueOf = (mana: string): number =>
  (mana.match(/\{[^}]+\}/g) ?? []).reduce((sum, s) => {
    const inner = s.slice(1, -1);
    return sum + (/^\d+/.test(inner) ? parseInt(inner, 10) : /^[XYZ]$/.test(inner) ? 0 : 1);
  }, 0);

/** The colours of `mana` that a deck of `main` colours lacks, in the order of the cost: `{2}{W/U}{G}` lacks `G` in a `WR` deck. */
export function lackedOf(mana: string, main: string): string {
  const lacked = new Set<string>();
  for (const symbol of mana.match(/\{[^}]+\}/g) ?? []) {
    const parts = symbol.slice(1, -1).split("/");
    const colors = parts.filter((p) => /^[WUBRG]$/.test(p));
    // Any half of a hybrid symbol pays it, and so do 2 generic mana or 2 life.
    if (colors.length > 0 && colors.length === parts.length && !colors.some((c) => main.includes(c))) lacked.add(colors[0]!);
  }
  return [...lacked].join("");
}

/** By cost, with the lands last, then by name. */
export const byCost = (a: Named, b: Named): number => Number(!!a.land) - Number(!!b.land) || valueOf(a.m) - valueOf(b.m) || a.n.localeCompare(b.n);

export const percent = (rate: number): string => `${(rate * 100).toFixed(1)}%`;

/** `+14.0` or `−2.1`: the points between two win rates. */
export const points = (by: number): string => `${by < 0 ? "−" : "+"}${Math.abs(by * 100).toFixed(1)}`;

const FORMATS: Record<string, string> = {
  PremierDraft: "Premier Draft",
  TradDraft: "Traditional Draft",
  QuickDraft: "Quick Draft",
  PickTwoDraft: "Pick-Two Draft",
  TradSealed: "Traditional Sealed",
  CompDraft: "Competitive Draft",
};

/** A format of 17Lands as a person reads it: `OpenDraft_D2_Draft2B_Bo3` is "Open Draft". */
export const formatWords = (format: string): string => FORMATS[format] ?? format.split("_")[0]!.replace(/([a-z])([A-Z])/g, "$1 $2");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** `2026-12-05` as "5 Dec 2026". */
export function dayWords(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  return m && month ? `${Number(m[3])} ${month} ${m[1]}` : day;
}

const COLORS: Record<string, string> = { W: "white", U: "blue", B: "black", R: "red", G: "green" };

/** `WU` as "white and blue", for a screen reader. */
export const colorWords = (colors: string): string => [...colors.toUpperCase()].map((c) => COLORS[c] ?? c).join(" and ");

/** The place of a number, `3rd`. */
export function placeWords(place: number): string {
  const tens = place % 100;
  const end = tens > 10 && tens < 14 ? "th" : (["th", "st", "nd", "rd"][place % 10] ?? "th");
  return `${place}${end}`;
}

/** How far the large card of a deck stays from its pile and from the edges, in points. */
export const EDGE = 6;

/**
 * Where the large card starts, `large` points wide in a card of `width`: beside the pile, on its right where there is room and
 * else on its left, so that it never covers what the pointer is on. A phone may have room on neither side: then at the farther edge.
 */
export function besideOf(over: { left: number; right: number }, large: number, width: number): number {
  if (over.right + EDGE + large <= width - EDGE) return over.right + EDGE;
  if (over.left - EDGE - large >= EDGE) return over.left - EDGE - large;
  return over.left + over.right < width ? width - EDGE - large : EDGE;
}
