// The wiki's frame data, and what the extension keeps of it. Every read goes to the SuperCombo wiki's own MediaWiki API (`api.php`), one
// character at a time and only when a person opens it, and never to its pages, which its rules keep from programs. The words and
// numbers are the wiki's, under CC BY-SA 4.0: the views name it and link its page.
import { records, type Value } from "moyo/kit";
import { type Faces, facesOn } from "./faces";
import { type Fighter, fightersOf, type Game } from "./games";
import type { Move } from "./moves";
import { movesOf, picturesOf, withoutTwins } from "./reader";
import { keysOf } from "./search";

export const HOST = "srk.shib.live";
const API = `https://${HOST}/api.php`;

/** The wiki's page that a person reads, from its title. */
export const wikiOf = (title: string): string => `https://wiki.supercombo.gg/w/${title.replace(/ /g, "_").split("/").map(encodeURIComponent).join("/").replace(/%3A/g, ":")}`;

/** A character's moves, in the page's order. */
export type Data = { page: string; moves: Move[] };

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isObject) : []);

/** The wiki gave no answer at all, as with no network: its line is another one than an answer that says no. */
export class Unreached extends Error {}

const reach = (url: string): Promise<Response> =>
  fetch(url).catch(() => {
    throw new Unreached(`${HOST} did not answer.`);
  });

async function ask(query: Record<string, string>): Promise<Raw> {
  const words = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", ...query });
  const answer = await reach(`${API}?${words.toString()}`);
  if (!answer.ok) throw new Error(`${HOST} answered ${answer.status}.`);
  const body = (await answer.json()) as unknown;
  if (!isObject(body) || isObject(body.error)) throw new Error("The wiki gave an answer that this version cannot read.");
  return body;
}

/** The characters of a game that have frame data, from the pages that hold its templates. */
export async function fetchFighters(game: Game): Promise<Fighter[]> {
  const pages = await Promise.all(
    game.templates.map(async (template) => {
      const titles: string[] = [];
      let from: string | undefined;
      // A template stands on a few hundred pages at most: 500 a turn.
      for (let turn = 0; turn < 4; turn++) {
        const body = await ask({ list: "embeddedin", eititle: `Template:${template}`, einamespace: "0", eilimit: "500", ...(from ? { eicontinue: from } : {}) });
        titles.push(...list(isObject(body.query) ? body.query.embeddedin : []).map((p) => String(p.title)));
        from = isObject(body.continue) && typeof body.continue.eicontinue === "string" ? body.continue.eicontinue : undefined;
        if (!from) break;
      }
      return titles;
    }),
  );
  const fighters = fightersOf(game, pages.flat());
  if (fighters.length === 0) throw new Error("The wiki gave no character for this game.");
  return fighters;
}

/** The portraits of the game's characters, from the page of the game that shows them. */
export async function fetchFaces(game: Game, fighters: Fighter[]): Promise<Faces> {
  const page = game.faces ?? game.prefix;
  const body = await ask({ action: "parse", page, prop: "text", redirects: "1", disablelimitreport: "1" });
  if (!isObject(body.parse) || typeof body.parse.text !== "string") throw new Error("The wiki gave an answer that this version cannot read.");
  return facesOn(body.parse.text, page, fighters);
}

/** A character's moves, from each of its pages. None is an answer too: the wiki has the page, and no move on it yet. */
export async function fetchData(game: Game, fighter: Fighter): Promise<Data> {
  const first = `${game.prefix}/${fighter.name}`;
  const titles = [...new Set([...fighter.pages, ...(game.overview ? [first] : [])])].slice(0, 10);
  const body = await ask({ prop: "revisions", rvprop: "content", rvslots: "main", titles: titles.join("|") });
  const texts = new Map(
    list(isObject(body.query) ? body.query.pages : []).flatMap((p) => {
      const slots = list(p.revisions)[0]?.slots;
      const main = isObject(slots) ? slots.main : undefined;
      return isObject(main) && typeof main.content === "string" ? [[String(p.title), main.content] as const] : [];
    }),
  );
  if (!fighter.pages.some((t) => texts.has(t))) throw new Error("The wiki has no such page now.");
  const moves = withoutTwins(fighter.pages.flatMap((t) => movesOf(texts.get(t) ?? "")));
  const shown = game.overview ? picturesOf(texts.get(first) ?? "") : undefined;
  if (shown) for (const move of moves) {
    // The overview may write the input in another way: `66B` for what the data calls `33/66/99B`.
    const key = move.pictures ? undefined : [move.input, ...keysOf(move.input)].find((k) => shown.has(k));
    if (key) move.pictures = shown.get(key)!;
  }
  return { page: wikiOf(first), moves };
}

/** A file of the wiki that shows a move: a small picture, a GIF or a video, with its shape when the wiki says it. */
export type Shown = { file: string; is: "picture" | "gif" | "video"; url: string; width?: number; height?: number };

const seen = new Map<string, Shown>();
/** The widest picture that a view asks for, in pixels: the wiki makes a smaller copy of a larger one. */
const WIDE = 300;

/** Where the files `names` are. One that the wiki lacks is left out: many pages name a picture that nobody has added yet. */
export async function fetchShown(names: string[]): Promise<Shown[]> {
  const plain = (name: string) => name.replace(/_/g, " ").trim().replace(/^./, (c) => c.toUpperCase());
  const missing = [...new Set(names.map(plain))].filter((name) => !seen.has(name));
  if (missing.length > 0) {
    const body = await ask({ prop: "imageinfo", iiprop: "url|size|mime", iiurlwidth: String(WIDE), titles: missing.slice(0, 50).map((name) => `File:${name}`).join("|") });
    for (const page of list(isObject(body.query) ? body.query.pages : [])) {
      const info = list(page.imageinfo)[0];
      if (!info || typeof info.url !== "string") continue;
      const mime = String(info.mime);
      const is = mime.startsWith("video/") ? "video" : mime === "image/gif" ? "gif" : mime.startsWith("image/") ? "picture" : undefined;
      if (!is) continue;
      const small = is === "picture" && typeof info.thumburl === "string" && info.thumburl !== "" ? info.thumburl : info.url;
      const file = String(page.title).replace(/^File:/, "");
      const size = Number(info.width) > 0 && Number(info.height) > 0 ? { width: Number(info.width), height: Number(info.height) } : {};
      // The wiki's own site asks a browser to prove itself before it gives a file; the host of its API serves the same files.
      seen.set(file, { file, is, url: small.replace(/^https:\/\/wiki\.supercombo\.gg\//, `https://${HOST}/`), ...size });
    }
  }
  return names.map(plain).flatMap((name) => seen.get(name) ?? []);
}

/** The bytes of a file. */
export async function fetchBytes(url: string): Promise<Uint8Array> {
  const answer = await reach(url);
  if (!answer.ok) throw new Error(`${HOST} answered ${answer.status}.`);
  return new Uint8Array(await answer.arrayBuffer());
}

// What is kept. A record holds 32 KB, and a character's moves are up to about 130 KB: they are kept in parts, each with the same mark, and a
// set whose parts do not all carry it (another device writes them now) counts as none.
type Part = { mark: string; parts: number; page: string; moves: Value[] };
const parts = records<Part>("moves");
const state = records<Value>("state");
const PART = 26_000;
/** The characters whose moves are kept: the ones opened last. All of them stay far under the 10 MB that an extension may keep. */
export const MOST_KEPT = 40;

const bytesOf = (s: string): number => {
  let n = 0;
  for (const c of s) n += c < "\u0080" ? 1 : c < "\u0800" ? 2 : c.length === 1 ? 3 : 4;
  return n;
};
const markOf = (s: string): string => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return `${s.length}-${h.toString(36)}`;
};

/** The key of a character's records. A key holds plain letters alone, so another sign is written as its number. */
export const keyOf = (game: string, who: string): string => `${game}.${who.replace(/[^A-Za-z0-9]/g, (c) => `-${c.charCodeAt(0).toString(36)}-`)}`;

/** What tells two sets of moves apart, for data as the wiki's pages give it: Moyo gives a record back with its keys in another order. */
export const markOfData = (data: Data): string => markOf(JSON.stringify(data));

/** The records that hold `data`. */
export function split(data: Data): Part[] {
  const groups: Move[][] = [[]];
  let bytes = 0;
  for (const move of data.moves) {
    const more = bytesOf(JSON.stringify(move)) + 1;
    if (bytes + more > PART && groups.at(-1)!.length > 0) {
      groups.push([]);
      bytes = 0;
    }
    groups.at(-1)!.push(move);
    bytes += more;
  }
  const mark = markOfData(data);
  return groups.map((moves) => ({ mark, parts: groups.length, page: data.page, moves: moves as unknown as Value[] }));
}

/** The records of one character: `/` ends its key, and `0` is the sign after it. */
const kept = (key: string) => parts.list({ from: `${key}/`, to: `${key}0` });

/** The characters kept, the last opened first, and when the wiki gave each one's moves. */
type Order = { key: string; at: number }[];
const keptOrder = async (): Promise<Order> => {
  const found = await state.get("order");
  return list(found).flatMap((o) => (typeof o.key === "string" && typeof o.at === "number" ? [{ key: o.key, at: o.at }] : []));
};

/** The frame data kept for a character, its mark, and when it came from the wiki. */
export async function keptData(game: string, who: string): Promise<{ data: Data; mark: string; at?: number } | undefined> {
  const rows = await kept(keyOf(game, who));
  const first = rows[0]?.value;
  if (!first || rows.length !== first.parts || rows.some((r) => r.value.mark !== first.mark)) return undefined;
  const at = (await keptOrder().catch((): Order => [])).find((o) => o.key === keyOf(game, who))?.at;
  return { data: { page: first.page, moves: rows.flatMap((r) => r.value.moves as unknown as Move[]) }, mark: first.mark, ...(at ? { at } : {}) };
}

/** Keeps the data of a character, only when it changed: each record goes to every device of the account. The one opened longest ago makes room. */
export async function keepData(game: string, who: string, data: Data, had?: string): Promise<void> {
  const key = keyOf(game, who);
  const now = split(data);
  if (now[0]!.mark !== had) {
    for (let i = 0; i < now.length; i++) await parts.put(`${key}/${i}`, now[i]!);
    for (const old of await kept(key)) if (Number(old.key.slice(key.length + 1)) >= now.length) await parts.remove(old.key);
  }
  const next = [{ key, at: Date.now() }, ...(await keptOrder()).filter((o) => o.key !== key)];
  for (const old of next.slice(MOST_KEPT)) for (const row of await kept(old.key)) await parts.remove(row.key);
  await state.put("order", next.slice(0, MOST_KEPT));
}

/** What the person looked at last, on any of their devices: the game, the character that they had open in each, the games picked last, and the characters picked last in each. */
export type Last = { game: string; who: Record<string, string>; recent: Recent[]; cast: Record<string, Recent[]> };
/** A game or a character that was picked, and when. */
export type Recent = { id: string; at: number };
/** The most games, and the most characters of one, that the pane offers at its top. */
export const MOST_RECENT = 5;

/** The recent ones after `id` is picked: it comes first, whether it was among them or not, and the last one makes room. */
export const withRecent = (recent: Recent[], id: string, at: number): Recent[] => [{ id, at }, ...recent.filter((r) => r.id !== id)].slice(0, MOST_RECENT);

export const keptLast = async (): Promise<Last | undefined> => {
  const last = await state.get("last");
  if (!isObject(last) || typeof last.game !== "string" || !isObject(last.who)) return undefined;
  const recents = (v: unknown): Recent[] => list(v).flatMap((r) => (typeof r.id === "string" && typeof r.at === "number" ? [{ id: r.id, at: r.at }] : []));
  return { game: last.game, who: Object.fromEntries(Object.entries(last.who).filter((e): e is [string, string] => typeof e[1] === "string")), recent: recents(last.recent), cast: Object.fromEntries(Object.entries(isObject(last.cast) ? last.cast : {}).map(([id, v]) => [id, recents(v)])) };
};
export const keepLast = (last: Last): Promise<void> => state.put("last", last);

/** The characters kept for a game. */
export const keptFighters = async (game: string): Promise<Fighter[] | undefined> => {
  const found = await state.get(`fighters.${game}`);
  return Array.isArray(found) ? (found as unknown as Fighter[]) : undefined;
};
export const keepFighters = (game: string, fighters: Fighter[]): Promise<void> => state.put(`fighters.${game}`, fighters as unknown as Value);

/** A week: how long the portraits of a game stay before they are asked for again. */
const FACES_STAY = 7 * 24 * 3600_000;
/** The portraits kept for a game, and whether it is time to ask for them again: they are old, or a day has passed and `fighters` has one without. */
export async function keptFaces(game: string): Promise<{ faces: Faces; late: (fighters: Fighter[], now: number) => boolean } | undefined> {
  const kept = await state.get(`faces.${game}`);
  if (!isObject(kept) || typeof kept.at !== "number" || !isObject(kept.of)) return undefined;
  const at = kept.at;
  const faces: Faces = Object.fromEntries(
    Object.entries(kept.of).flatMap(([name, f]) => (isObject(f) && typeof f.file === "string" && Number(f.width) > 0 && Number(f.height) > 0 ? [[name, { file: f.file, width: Number(f.width), height: Number(f.height) }]] : [])),
  );
  return { faces, late: (fighters, now) => now - at > FACES_STAY || (now - at > FACES_STAY / 7 && fighters.some((f) => !faces[f.name])) };
}
export const keepFaces = (game: string, faces: Faces, at: number): Promise<void> => state.put(`faces.${game}`, { at, of: faces } as unknown as Value);
