// What the two cards draw, and the words they share. The components import this file, so it reaches a chat's members: it names no
// host and fetches nothing.
import { dateName, kanji, type Lang, WORDS } from "./japanese";

/** A ring name in brushed kanji, on a Japanese card: its place on the sheet of names, and how wide it is there, in pixels. */
export type Drawn = [at: number, width: number];

/** A wrestler of the ranking: his ring name, where he is from, his stable, and the place of his photo in the card's sheets. */
export type Man = { name: string; from: string; stable: string; photo?: number; drawn?: Drawn };

/** A line of the ranking: `Maegashira` and 3, with its east and its west. A rank held once has one side empty. */
export type Row = { rank: string; number: number; east?: Man; west?: Man };

/** The ranking of the top division for one tournament. Its days are written `2027-01-10`. */
export type Banzuke = { lang?: Lang; basho: string; from: string; to: string; rows: Row[] };

/** One side of a bout: the record is the site's, which counts this bout once it was fought. */
export type Side = { name: string; rank: string; wins: number; losses: number; absent?: number; photo?: number; drawn?: Drawn };

/** A bout. `won` and `by` come once it was fought. */
export type Bout = { east: Side; west: Side; won?: "east" | "west"; by?: string };

/** A day of one division, its first bout first, as the site lists it. A day that is not out yet has no bout. */
export type Torikumi = { lang?: Lang; division: string; day: number; on: string; bouts: Bout[]; playoff?: Bout[] };

/** The photos travel as sheets, since a card carries four pictures at most: each `COLUMNS` by `LINES` square photos. */
export const COLUMNS = 6;
export const LINES = 4;
export const PER_SHEET = COLUMNS * LINES;

/** The names of a Japanese card travel as one more sheet, the last: each in a cell of `NAME_WIDTH` by `NAME_HEIGHT` pixels, from its left edge. */
export const NAME_COLUMNS = 4;
export const NAME_LINES = 12;
export const NAME_WIDTH = 155;
export const NAME_HEIGHT = 44;

const SHORT: Record<string, string> = { Yokozuna: "Y", Ozeki: "O", Sekiwake: "S", Komusubi: "K", Maegashira: "M", Juryo: "J", Makushita: "Ms", Sandanme: "Sd", Jonidan: "Jd", Jonokuchi: "Jk" };

/** `Maegashira #17` as fans write it, `M17`; a rank with no number keeps its letter alone. */
export function shortRank(rank: string): string {
  const [, name, number] = /^(\S+)(?:\s*#(\d+))?/.exec(rank) ?? [];
  return name && SHORT[name] ? `${SHORT[name]}${number ?? ""}` : rank;
}

/** `Maegashira #17` in words, `Maegashira 17`. */
export const rankWords = (rank: string): string => rank.replace("#", "");

/** The record of a side as it stood before the bout: the site's counts the bout, so it would give the result away. */
export function before(bout: Bout, side: "east" | "west"): Side {
  const s = bout[side];
  if (!bout.won) return s;
  return bout.won === side ? { ...s, wins: Math.max(0, s.wins - 1) } : { ...s, losses: Math.max(0, s.losses - 1) };
}

/** `6–1`, and `6–2–6` with six days of absence. */
export const record = (s: Side): string => [s.wins, s.losses, ...(s.absent ? [s.absent] : [])].join("–");

/** `6勝1敗`, and `6勝2敗6休` with six days of absence. */
export const recordName = (s: Side): string => `${s.wins}勝${s.losses}敗${s.absent ? `${s.absent}休` : ""}`;

/** How many bouts a tab shows before its list scrolls. */
export const PER_TAB = 7;

/** A day's bouts under their tabs, the highest ranks first: at most three tabs, and one with no name for a short day. */
export function tabsOf(bouts: Bout[], lang: Lang = "en"): { name: string; bouts: Bout[] }[] {
  const all = [...bouts].reverse();
  const [final, middle, opening] = WORDS[lang].tabs;
  const names = all.length <= PER_TAB + 1 ? [""] : all.length <= PER_TAB * 2 ? [final, opening] : [final, middle, opening];
  const size = Math.ceil(all.length / names.length);
  return names.map((name, i) => ({ name, bouts: all.slice(i * size, (i + 1) * size) }));
}

/** The ranking under its tabs: the titled ranks (san'yaku), then the maegashira in two halves. */
export function groupsOf(rows: Row[], lang: Lang = "en"): { name: string; rows: Row[] }[] {
  const plain = rows.filter((r) => r.rank === "Maegashira");
  const half = Math.ceil(plain.length / 2);
  const named = (some: Row[]) => ({ name: lang === "ja" ? `前頭${kanji(some[0]?.number ?? 0)}〜${kanji(some.at(-1)?.number ?? 0)}` : `M${some[0]?.number}–${some.at(-1)?.number}`, rows: some });
  return [{ name: lang === "ja" ? "三役以上" : "San’yaku", rows: rows.filter((r) => r.rank !== "Maegashira") }, named(plain.slice(0, half)), named(plain.slice(half))].filter((g) => g.rows.length > 0);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** `2027-01-10` and `2027-01-24` as `January 10 to 24, 2027`, or `令和9年1月10日〜24日`. */
export function daysWords(from: string, to: string, lang: Lang = "en"): string {
  const [year, month, day] = from.split("-").map(Number);
  const [, last, end] = to.split("-").map(Number);
  if (!year || !month || !day || !last || !end) return "";
  if (lang === "ja") return `${dateName(from)}〜${last === month ? "" : `${last}月`}${end}日`;
  return `${MONTHS[month - 1]} ${day} to ${last === month ? "" : `${MONTHS[last - 1]} `}${end}, ${year}`;
}

/** `July 18, 2026`, as the site writes a day, as `2026-07-18`. */
export function dayOfWords(words: string): string {
  const [, month, day, year] = /^(\S+) (\d+), (\d+)$/.exec(words) ?? [];
  const at = MONTHS.indexOf(month ?? "") + 1;
  return at ? `${year}-${at}-${day}` : "";
}
