// The official wiki of League of Legends (https://wiki.leagueoflegends.com, kept by its players with Riot): an item's page, and
// a champion's. Riot's own data files say "deals bonus physical damage" where the wiki says "200% base AD", so the numbers come
// from the page that a reader sees. Its API is closed to programs by its `robots.txt`; its pages are not.
import type { Ability, Base, Effect, Item } from "./facts";
import { text } from "./net";

export const WIKI = "https://wiki.leagueoflegends.com";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", times: "×", minus: "−", hellip: "…" };

/** The words that a reader sees in a piece of the page, on one line. */
export const wordsOf = (html: string): string =>
  html
    .replace(/<style[\s\S]*?<\/style>|<sup class="reference[\s\S]*?<\/sup>|<!--[\s\S]*?-->/g, "")
    // A key of the keyboard is a picture alone: "Aphelios' [Q] ability".
    .replace(/<img\b[^>]*?\ssrc="[^"]*\/([QWER])\.png[^"]*"[^>]*>/g, "$1")
    .replace(/<br\s*\/?>|<\/(?:p|li|div|dd|dt)>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/g, (all, name: string) => ENTITIES[name] ?? all)
    .replace(/[\s\u00a0]+/g, " ")
    // Two ways to say one value, of which the page shows the first: "「 1.5% every 0.5 seconds 」「 15% every 5 seconds 」".
    .replace(/\s*「\s*([^「」]*?)\s*」((?:\s*「[^「」]*」)*)\s*/g, " $1 ")
    .replace(/ ([.,;:)])/g, "$1")
    .replace(/\( /g, "(")
    .trim();

/** What the `div` that starts at `start` holds, up to its own end. */
export function inside(html: string, start: number): string {
  const open = html.indexOf(">", start) + 1;
  const tag = /<(\/?)div\b/g;
  tag.lastIndex = open;
  let depth = 1;
  for (let m = tag.exec(html); m; m = tag.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(open, m.index);
  }
  return html.slice(open);
}

/** What each `div` with exactly the classes `name` holds, in the page's order. */
function blocks(html: string, name: string): string[] {
  const all: string[] = [];
  const mark = `<div class="${name}"`;
  for (let at = html.indexOf(mark); at >= 0; at = html.indexOf(mark, at + 1)) all.push(inside(html, at));
  return all;
}

/** The page's text with the underscores of its class names, which the wiki writes as `&#95;`. */
const plain = (html: string): string => html.replaceAll("&#95;", "_");

/** The address of a picture of the page. */
const pictureOf = (html: string | undefined): string | undefined => {
  const src = /<img\b[^>]*?\ssrc="([^"]+)"/.exec(html ?? "")?.[1]?.replaceAll("&amp;", "&");
  return src === undefined ? undefined : src.startsWith("/") ? `${WIKI}${src}` : src.startsWith(`${WIKI}/`) ? src : undefined;
};

/** A small picture's own file: the wiki draws "thumb/Sheen_item.png/32px-Sheen_item.png" from "Sheen_item.png". */
const whole = (src: string): string => src.replace(/\/thumb\/(.+?)\/\d+px-[^/?]+/, "/$1");

const numberOf = (words: string | undefined): number | undefined => {
  const n = Number((words ?? "").replace(/[^\d.]/g, ""));
  return words && /\d/.test(words) && Number.isFinite(n) ? Math.round(n) : undefined;
};

/** An effect's name and its words: "Unique – Spellblade: After using an ability, …". */
function effectOf(row: string, kind: string): Effect | undefined {
  const all = wordsOf(row);
  if (all === "") return undefined;
  const lead = /^\s*<span class="template_sbc"><b>([\s\S]*?)<\/b><\/span>/.exec(row);
  if (!lead) return { name: kind, text: all };
  const said = wordsOf(lead[1]!);
  const name = said.replace(/^(?:Unique|Passive|Active|Consume)\s*[–-]?\s*/, "").replace(/:$/, "").trim();
  return { name: name === "" ? kind : kind === "Active" ? `${name} (active)` : name, text: all.slice(said.length).replace(/^\s*:?\s*/, "") };
}

/** The item that a page shows, with the addresses of its picture and of its parts' pictures: none for a page of another kind. */
export function itemOfPage(page: string): { item: Item; picture?: string; parts: string[] } | undefined {
  const html = plain(page);
  const start = html.indexOf('<div class="infobox">');
  if (start < 0) return undefined;
  const box = inside(html, start);
  const name = wordsOf(blocks(box, "infobox-title")[0] ?? "");
  const facts = new Map(blocks(box, "infobox-data-row").flatMap((row) => {
    const label = wordsOf(blocks(row, "infobox-data-label")[0] ?? "");
    return label === "" ? [] : [[label, wordsOf(blocks(row, "infobox-data-value")[0] ?? "")] as const];
  }));
  // Only an item's box has the item's number at Riot and what it costs or sells for.
  if (name === "" || !facts.has("ID") || !(facts.has("Cost") || facts.has("Sell"))) return undefined;
  const item: Item = { name, stats: [], effects: [], recipe: [] };
  const cost = numberOf(facts.get("Cost"));
  const sell = numberOf(facts.get("Sell"));
  if (cost !== undefined) item.cost = cost;
  if (sell !== undefined) item.sell = sell;
  let parts: string[] = [];
  for (const section of box.split('<div class="infobox-header">').slice(1)) {
    const kind = wordsOf(section.slice(0, section.indexOf("</div>")));
    // The box has three tabs of stats for an item that Ornn can improve: the first is the item as it is bought.
    const body = section.slice(section.indexOf("</div>") + 6).split('data-title="Masterwork"')[0]!;
    const rows = blocks(body, "infobox-data-value");
    if (kind === "Stats") item.stats = rows.map(wordsOf).filter((s) => /^[+-]/.test(s));
    else if (/^(?:Passive|Active|Consume|Consumable)$/.test(kind)) item.effects.push(...rows.flatMap((row) => effectOf(row, kind) ?? []));
    else if (kind === "Limitations") item.limit = wordsOf(rows[0] ?? "");
    else if (kind === "Recipe") {
      const recipe = [...(rows[0] ?? "").matchAll(/data-item="([^"]+)"[\s\S]*?<img\b[^>]*?\ssrc="([^"]+)"/g)];
      item.recipe = recipe.map((m) => wordsOf(m[1]!));
      parts = recipe.flatMap((m) => pictureOf(`<img src="${m[2]!}"`) ?? []).map(whole);
      const joined = numberOf(/representing (\d+) Gold/.exec(rows[0] ?? "")?.[1]);
      if (joined !== undefined) item.combine = joined;
    }
  }
  if (!item.limit) delete item.limit;
  const picture = pictureOf(blocks(box, "infobox-image")[0]);
  return { item, ...(picture ? { picture: whole(picture) } : {}), parts: parts.length === item.recipe.length ? parts : [] };
}

const KEYS: Record<string, string> = { innate: "P", q: "Q", w: "W", e: "E", r: "R" };

/** What an ability costs and how long it waits, without the words that its label says already. */
const statOf = (stats: Map<string, string>, ...labels: string[]): string | undefined => labels.map((l) => stats.get(l)).find((v) => v !== undefined && v !== "" && !/^none$/i.test(v));

/** The abilities of a champion's page, the passive first, and the address of each one's picture. */
export function abilitiesOfPage(page: string): { ability: Ability; picture?: string }[] {
  const html = plain(page);
  const all: { ability: Ability; picture?: string }[] = [];
  for (const m of html.matchAll(/<div class="skill skill_(innate|q|w|e|r)"/g)) {
    for (const box of blocks(inside(html, m.index), "ability-info-container")) {
      const name = wordsOf(blocks(box, "ability-info-stats__ability")[0] ?? "");
      const content = blocks(box, "ability-info-content")[0] ?? "";
      if (name === "" || content === "") continue;
      const stats = new Map(blocks(box, "ability-info-stats__stat").map((s) => [wordsOf(blocks(s, "ability-info-stats__stat-label")[0] ?? "").replace(/:$/, "").toUpperCase(), wordsOf(blocks(s, "ability-info-stats__stat-value")[0] ?? "")]));
      const rows = blocks(content, "ability-info-row");
      const said = rows.map((row) => wordsOf(blocks(row, "ability-info-description")[0] ?? blocks(row, "ability-info-description no-stats")[0] ?? "")).filter((t) => t !== "");
      const levels = [...content.matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)].map((l) => ({ name: wordsOf(l[1]!).replace(/:$/, ""), value: wordsOf(l[2]!) }));
      const cost = statOf(stats, "COST");
      const cooldown = statOf(stats, "COOLDOWN", "STATIC COOLDOWN", "RECHARGE");
      const picture = pictureOf(blocks(content, "ability-info-icon")[0]);
      all.push({ ability: { key: KEYS[m[1]!]!, name, text: said.join("\n"), levels, ...(cost ? { cost } : {}), ...(cooldown ? { cooldown } : {}) }, ...(picture ? { picture: whole(picture) } : {}) });
    }
  }
  return all;
}

/** The ids of the page's box of base statistics, and what each is called. */
const STATS: readonly (readonly [string, string])[] = [
  ["Health", "Health"],
  ["ResourceBar", ""],
  ["AttackDamage", "Attack damage"],
  ["Armor", "Armor"],
  ["MagicResist", "Magic resist"],
  ["MovementSpeed", "Move speed"],
  ["AttackRange", "Attack range"],
];

/** The base statistics of a champion's page, each at level 1 with what a level adds. */
export function statsOfPage(page: string): Base[] {
  const html = plain(page);
  const start = html.indexOf('<div class="infobox lvlselect type-champion-stats"');
  if (start < 0) return [];
  const box = inside(html, start);
  const all = STATS.flatMap(([id, name]): Base[] => {
    const at1 = Number(new RegExp(`id="${id}_"[^>]*>([\\d.]+)<`).exec(box)?.[1]);
    if (!Number.isFinite(at1) || at1 === 0) return [];
    const grows = Number(new RegExp(`id="${id}__lvl"[^>]*>\\+?([\\d.]+)<`).exec(box)?.[1]);
    // What fills the second bar has a name of its own: mana, energy, fury.
    const resource = id === "ResourceBar" ? (/<a href="\/en-us\/([A-Za-z_]+)"[^>]*>(?:(?!<a )[\s\S])*?id="ResourceBar_"/.exec(box)?.[1]?.replaceAll("_", " ") ?? "Mana") : name;
    return [{ name: resource, at1, ...(grows > 0 ? { grows } : {}) }];
  });
  // A level adds a share of the speed's own ratio, which is the base where the page names none.
  const speeds = blocks(box, "infobox-data-row").map(wordsOf);
  const speed = (label: string) => Number(/[\d.]+/.exec(speeds.find((row) => row.startsWith(label))?.slice(label.length) ?? "")?.[0]);
  const at1 = speed("Base AS");
  const grows = Math.round((speed("AS ratio") || at1) * speed("Bonus AS") * 100) / 10000;
  const after = all.findIndex((s) => s.name === "Attack damage") + 1;
  return at1 > 0 ? [...all.slice(0, after), { name: "Attack speed", at1, ...(grows > 0 ? { grows } : {}) }, ...all.slice(after)] : all;
}

/** The title that an address of the wiki names, "Infinity Edge": none for a page of the wiki's own, such as "Special:Search". */
export function titleOfAddress(url: string): string | undefined {
  const m = /^https:\/\/wiki\.leagueoflegends\.com\/en-us\/([^?#]+)/.exec(url);
  if (!m) return undefined;
  try {
    const title = decodeURIComponent(m[1]!).replaceAll("_", " ").trim();
    return title === "" || /^[A-Z][A-Za-z ]*:\S/.test(title) ? undefined : title;
  } catch {
    return undefined;
  }
}

/** The page's address of an item or a champion. Riot's list capitalizes "Blade of The Ruined King", and the wiki does not. */
export const wikiPage = (name: string): string => `${WIKI}/en-us/${encodeURIComponent(name.replace(/ The /g, " the ").replaceAll(" ", "_"))}`;

export const fetchPage = (name: string): Promise<string> => text(wikiPage(name));
