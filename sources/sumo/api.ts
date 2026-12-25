// What the Japan Sumo Association's site gives of the ranking (banzuke) and of a day's matches (torikumi). Its pages come empty and
// ask for their values as JSON: this file asks its English pages' two addresses. The Japanese pages' own addresses refuse any
// request that does not come from the page (403, seen on 2026-12-25), and need not be asked: the English answers name the moves, the
// ranks of a day and the tournament in both languages. The kanji of a ring name are there as a picture alone, which carries the
// wrestler's number. The site holds the current tournament alone: a day's address gives nothing before its matches are out.
import { OffscreenCanvas } from "nsh";
import { type Banzuke, type Bout, COLUMNS, dayOfWords, type Drawn, LINES, type Man, NAME_COLUMNS, NAME_HEIGHT, NAME_LINES, NAME_WIDTH, PER_SHEET, type Row, type Side, type Torikumi } from "./facts";
import { dateName, DIVISIONS, homeName, type Lang } from "./japanese";
import { inkOf } from "./png";

const SITE = "https://www.sumo.or.jp";

/** What an address of the site names: the ranking, or a day of a division, 1 for the top one (makuuchi) to 6, in the page's language. */
export type Page = { lang: Lang } & ({ page: "banzuke" } | { page: "torikumi"; division: number; day: number });

export function pageOfAddress(url: string): Page | undefined {
  const path = /^https:\/\/(?:www\.)?sumo\.or\.jp(\/[^?#]*)/.exec(url)?.[1];
  if (!path) return undefined;
  const lang = path.startsWith("/En") ? "en" : "ja";
  if (/^\/(?:EnHonbashoBanzuke\/index|ResultBanzuke\/table)\/?$/.test(path)) return { lang, page: "banzuke" };
  const m = /^\/(?:EnHonbashoMain|ResultData)\/torikumi\/([1-6])\/(\d{1,2})\/?$/.exec(path);
  const day = Number(m?.[2]);
  return m && day >= 1 && day <= 15 ? { lang, page: "torikumi", division: Number(m[1]), day } : undefined;
}

/** The ranking as the site answers it: the fields that the card reads. An empty side has a `banzuke_id` of 0. */
export type BanzukeAnswer = {
  BanzukeTable?: { banzuke_id: number; banzuke_name: string; ew: number; number?: number | ""; shikona: string; pref_id?: number | string; pref_name: string; heya_name: string; photo?: string }[];
  BashoInfo?: { start_date?: string; end_date?: string; basho_name_eng?: string; year_eng?: string; basho_name?: string; year_jp?: string };
};

type SideAnswer = { shikona_eng: string; shikona?: string; shikona_kana?: string; banzuke_name_eng: string; banzuke_name?: string; won_number: number | string; lost_number: number | string; rest_eng?: string };
export type BoutAnswer = { judge: number; technic_name_eng?: string; technic_name?: string; east: SideAnswer; west: SideAnswer };

/** A day as the site answers it: `judge` is 1 when the east won, 2 when the west did, and 0 before the bout. */
export type TorikumiAnswer = { dayHead?: string; kakuName?: string; day?: string | number; TorikumiData?: BoutAnswer[]; FinalMuch?: BoutAnswer[] };

const plain = (text: string | undefined): string => (text ?? "").replace(/&nbsp;/g, " ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

/** Where a wrestler's photo and his drawn name are on the card's sheets, by the name of his photo's file: none for what did not come. */
export type Places = (file: string | undefined) => { photo?: number; drawn?: Drawn };

/** The files of the photos that the ranking names, in its order. */
export const photosOfBanzuke = (answer: BanzukeAnswer): string[] => (answer.BanzukeTable ?? []).flatMap((m) => (m.banzuke_id && m.photo ? [m.photo] : []));

export function banzukeOf(answer: BanzukeAnswer, place: Places, lang: Lang = "en"): Banzuke | undefined {
  const table = answer.BanzukeTable ?? [];
  const info = answer.BashoInfo;
  const rows: Row[] = [];
  // The site lists each line's east, then its west.
  for (let i = 0; i < table.length; i += 2) {
    const [east, west] = [table[i], table[i + 1]].map((m) => (m?.banzuke_id ? m : undefined));
    const one = east ?? west;
    if (!one) continue;
    const man = (m: typeof one): Man => ({ name: plain(m.shikona), from: lang === "ja" ? homeName(m.pref_id, plain(m.pref_name)) : plain(m.pref_name), stable: plain(m.heya_name), ...place(m.photo) });
    rows.push({ rank: plain(one.banzuke_name).replace(/\s*#\d+$/, ""), number: one.number || 1, ...(east ? { east: man(east) } : {}), ...(west ? { west: man(west) } : {}) });
  }
  if (rows.length === 0) return undefined;
  const basho = lang === "ja" ? `${info?.year_jp ?? ""}${info?.basho_name ?? ""}` : [info?.basho_name_eng, info?.year_eng].filter((part) => !!part).join(" ");
  return { ...(lang === "ja" ? { lang } : {}), basho, from: info?.start_date ?? "", to: info?.end_date ?? "", rows };
}

/** The file of a wrestler's photo: the site draws the names of the two top divisions as pictures, which carry the same number. */
const photoOfSide = (s: SideAnswer): string | undefined => {
  const number = /\/(\d{8})_/.exec(s.shikona ?? "")?.[1];
  return number && `${number}.jpg`;
};

export const photosOfTorikumi = (answer: TorikumiAnswer): string[] =>
  // The highest ranks first: they are the last bouts.
  [...(answer.TorikumiData ?? [])].reverse().flatMap((b) => [b.east, b.west].flatMap((s) => photoOfSide(s) ?? []));

/** A name in Japanese: in kana where the site draws its kanji, else in kanji, without the reading that some have under them. */
const japaneseName = (s: SideAnswer): string => plain(s.shikona?.split(/<br/i)[0]) || plain(s.shikona_kana) || plain(s.shikona_eng);

export function torikumiOf(answer: TorikumiAnswer, place: Places, lang: Lang = "en"): Torikumi | undefined {
  const head = /^Day (\d+) (.+)$/.exec(plain(answer.dayHead));
  if (!head) return undefined;
  const ja = lang === "ja";
  const side = (s: SideAnswer): Side => {
    const absent = Math.abs(Number.parseInt(s.rest_eng ?? "", 10)) || 0;
    return { name: ja ? japaneseName(s) : plain(s.shikona_eng), rank: (ja && plain(s.banzuke_name).replace(/枚目$/, "")) || plain(s.banzuke_name_eng), wins: Number(s.won_number) || 0, losses: Number(s.lost_number) || 0, ...(absent ? { absent } : {}), ...place(photoOfSide(s)) };
  };
  const bout = (b: BoutAnswer): Bout => {
    const by = (ja && plain(b.technic_name)) || plain(b.technic_name_eng);
    return { east: side(b.east), west: side(b.west), ...(b.judge === 1 || b.judge === 2 ? { won: b.judge === 1 ? "east" : "west", ...(by ? { by } : {}) } : {}) };
  };
  const playoff = (answer.FinalMuch ?? []).map(bout);
  const division = plain(answer.kakuName).replace(/ Division$/, "");
  const on = (ja && dateName(dayOfWords(head[2]!))) || head[2]!;
  return { ...(ja ? { lang } : {}), division: (ja && DIVISIONS[division]) || division, day: Number(head[1]), on, bouts: (answer.TorikumiData ?? []).map(bout), ...(playoff.length > 0 ? { playoff } : {}) };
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

/** The most bytes of one of a card's pictures. */
const MOST_PICTURE = 200 * 1024;

/** When the card goes without the photos that did not come, in milliseconds from its start: Moyo stops the hidden run after 10 seconds. */
const PATIENCE = 7500;

/**
 * When the site is asked once more, in milliseconds from the first request: on 2026-12-25 one request in a few took 4.6 seconds, and one
 * over 10, while the next one answered in 0.2. The first answer is the one that counts.
 */
const AGAIN = [1200, 3000];

/**
 * The part of it that the photos have, all together, and how many are asked for at once. The site gave all 43 of a ranking in 60 ms
 * on 2026-12-25: a photo that takes seconds was lost, and the card does not wait for it.
 */
const PHOTO_PATIENCE = 3500;
const AT_ONCE = 8;

/** The sheets of a day or of a ranking, at most: 48 wrestlers. A lower division has more, and no photos on the site. */
const MOST_SHEETS = 2;

/** The sizes of a photo on its sheet, in pixels, until the sheet holds `MOST_PICTURE`: the site's own first. */
const SIZES = [60, 48, 36];

/** What `ask` gives, or none when it fails or takes longer than `ms`. */
function orNone<T>(ask: Promise<T | undefined>, ms: number): Promise<T | undefined> {
  return new Promise((done) => {
    const late = setTimeout(() => done(undefined), ms);
    ask.catch(() => undefined).then((got) => {
      clearTimeout(late);
      done(got);
    });
  });
}

/** The first answer of `ask`, which is asked again at the times of `AGAIN` while none came, or at once after a failure. None once all failed. */
function firstOf<T>(ask: () => Promise<T | undefined>): Promise<T | undefined> {
  return new Promise((done) => {
    let started = 0;
    let failed = 0;
    const most = AGAIN.length + 1;
    const start = () => {
      if (started >= most) return;
      started++;
      ask()
        .catch(() => undefined)
        .then((got) => {
          if (got === undefined) {
            failed++;
            if (failed === most) finish(undefined);
            else if (failed === started) start();
            return;
          }
          finish(got);
        });
    };
    const timers = AGAIN.map((ms) => setTimeout(start, ms));
    const finish = (got: T | undefined) => {
      started = most;
      for (const timer of timers) clearTimeout(timer);
      done(got);
    };
    start();
  });
}

/** A picture that came, and its address: a canvas loads it again from there, as `sheetOf` says. */
type Came = { file: string; src: string; bytes: ArrayBuffer };

/** The files that come before `last`, `AT_ONCE` asked for at a time. */
async function filesOf(files: string[], address: (file: string) => string, last: number, stop: AbortSignal): Promise<Came[]> {
  const ask = async (file: string): Promise<Came | undefined> => {
    const src = address(file);
    const answer = await fetch(src, { signal: stop });
    return answer.ok ? { file, src, bytes: await answer.arrayBuffer() } : undefined;
  };
  const got: (Came | undefined)[] = [];
  let next = 0;
  const some = async () => {
    while (next < files.length && Date.now() < last) {
      const at = next++;
      got[at] = await orNone(ask(files[at]!), Math.max(0, last - Date.now()));
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, some));
  return Array.from(got).filter((p) => p !== undefined);
}

/**
 * What `draw` draws on `width` by `height` points, as large as `MOST_PICTURE` lets it be, or none when it never does. It draws the
 * site's pictures by their addresses: on the Mac, NSH 0.10 and 0.11 draw nothing for a JPEG or a PNG in a `data:` address, and say
 * nothing of it (2026-12-25: the photos of a real chat's card were empty circles). A picture that does not load leaves its place empty
 * too, so a sheet no larger than an empty one counts as none: the card then has the wrestlers' first letters.
 */
async function sheetOf(width: number, height: number, scales: number[], draw: (to: NonNullable<ReturnType<OffscreenCanvas["getContext"]>>, scale: number) => void): Promise<string | undefined> {
  for (const scale of scales) {
    const render = async (draws: boolean): Promise<ArrayBuffer | undefined> => {
      const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale));
      const to = canvas.getContext("2d");
      if (!to) return undefined;
      if (draws) draw(to, scale);
      return (await canvas.convertToBlob({ scale: 1 })).arrayBuffer();
    };
    const [drawn, empty] = await Promise.all([render(true), render(false)]);
    if (!drawn || !empty || drawn.byteLength <= empty.byteLength) return undefined;
    if (drawn.byteLength <= MOST_PICTURE) return `data:image/png;base64,${base64Of(drawn)}`;
  }
  return undefined;
}

/** The photos on their sheets. */
async function photoSheets(come: Came[]): Promise<string[]> {
  const parts = Array.from({ length: Math.ceil(come.length / PER_SHEET) }, (_, i) => come.slice(i * PER_SHEET, (i + 1) * PER_SHEET));
  const sheets = await Promise.all(
    parts.map((part) =>
      sheetOf(COLUMNS, LINES, SIZES, (to, size) => part.forEach((p, i) => to.drawImage(p.src, (i % COLUMNS) * size, Math.floor(i / COLUMNS) * size, size, size))),
    ),
  );
  return sheets.some((s) => s === undefined) ? [] : (sheets as string[]);
}

/** The empty lines over a name's ink in the site's picture. */
const NAME_TOP = 4;

export type Sheets = { pictures: string[]; place: Places };
const NO_SHEETS: Sheets = { pictures: [], place: () => ({}) };

/**
 * The photos `files` drawn on sheets and, for a Japanese card, the same wrestlers' names on one more. What does not come is left out,
 * and all is where the platform draws no canvas.
 */
async function sheetsOf(files: string[], lang: Lang, end: number, stop: AbortSignal): Promise<Sheets> {
  const wanted = [...new Set(files)].slice(0, PER_SHEET * MOST_SHEETS);
  const last = Math.min(end, Date.now() + PHOTO_PATIENCE);
  const [photos, names] = await Promise.all([
    filesOf(wanted, (file) => `${SITE}/img/sumo_data/rikishi/60x60/${file}`, last, stop),
    lang === "ja" ? filesOf(wanted, (file) => `${SITE}/img/top/banzuke_small/${file.slice(0, 8)}_yoko_b_shikona.png`, last, stop) : [],
  ]);
  const inked = names.flatMap((n) => {
    const ink = inkOf(n.bytes);
    return ink ? [{ ...n, ...ink }] : [];
  });
  // A canvas that never answers must not hold the card back: it has what is left, and a little more.
  const patience = Math.max(0, last - Date.now()) + 1000;
  const [faces, words] = await Promise.all([
    photos.length > 0 ? orNone(photoSheets(photos), patience) : undefined,
    inked.length > 0
      ? orNone(
          sheetOf(NAME_COLUMNS * NAME_WIDTH, NAME_LINES * NAME_HEIGHT, [1, 0.75], (to, scale) =>
            inked.forEach((n, i) =>
              to.drawImage(n.src, n.left, NAME_TOP, n.width, NAME_HEIGHT, (i % NAME_COLUMNS) * NAME_WIDTH * scale, Math.floor(i / NAME_COLUMNS) * NAME_HEIGHT * scale, n.width * scale, NAME_HEIGHT * scale),
            ),
          ),
          patience,
        )
      : undefined,
  ]);
  const photoAt = new Map(faces?.length ? photos.map((p, i) => [p.file, i]) : []);
  const nameAt = new Map(words ? inked.map((n, i): [string, Drawn] => [n.file, [i, n.width]]) : []);
  return {
    pictures: [...(faces ?? []), ...(words ? [words] : [])],
    place: (file = "") => {
      const [photo, drawn] = [photoAt.get(file), nameAt.get(file)];
      return { ...(photo === undefined ? {} : { photo }), ...(drawn ? { drawn } : {}) };
    },
  };
}

export type Found = { page: "banzuke"; banzuke: Banzuke; pictures: string[] } | { page: "torikumi"; torikumi: Torikumi; pictures: string[] };

/** What the page at `url` shows, with its wrestlers' photos, or none when it is another page or the site does not answer. */
export async function fetchPage(url: string): Promise<Found | undefined> {
  const at = pageOfAddress(url);
  if (!at) return undefined;
  const end = Date.now() + PATIENCE;
  const stop = AbortSignal.timeout(PATIENCE);
  const ask = <T>(path: string): Promise<T | undefined> =>
    firstOf(async () => {
      const answer = await fetch(`${SITE}${path}`, { signal: stop });
      return answer.ok ? ((await answer.json()) as T) : undefined;
    });
  if (at.page === "banzuke") {
    const answer = await ask<BanzukeAnswer>("/EnHonbashoBanzuke/indexAjax/1/1/");
    if (!answer) return undefined;
    const sheets = await sheetsOf(photosOfBanzuke(answer), at.lang, end, stop).catch(() => NO_SHEETS);
    const banzuke = banzukeOf(answer, sheets.place, at.lang);
    return banzuke && { page: "banzuke", banzuke, pictures: sheets.pictures };
  }
  const answer = await ask<TorikumiAnswer>(`/EnHonbashoMain/torikumiAjax/${at.division}/${at.day}/`);
  if (!answer) return undefined;
  const sheets = await sheetsOf(photosOfTorikumi(answer), at.lang, end, stop).catch(() => NO_SHEETS);
  const torikumi = torikumiOf(answer, sheets.place, at.lang);
  return torikumi && { page: "torikumi", torikumi, pictures: sheets.pictures };
}
