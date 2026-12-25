// The wiki's own markup, read just enough for its frame data: the templates of a page with their named values, its headings, and
// a value as the plain text that a person reads, its icons written as numpad directions and button names.

export type Template = { name: string; values: Record<string, string>; from: number; to: number };

/** The parts of the template that opens at `from`: its name, then each value. It counts what is nested, so that a `|` inside a link or another template splits nothing. */
function cut(text: string, from: number): { parts: string[]; to: number } | undefined {
  const parts: string[] = [];
  let depth = 0;
  let links = 0;
  let start = from + 2;
  for (let i = from; i < text.length; ) {
    const two = text.slice(i, i + 2);
    if (two === "{{") {
      depth++;
      i += 2;
    } else if (two === "}}") {
      depth--;
      if (depth === 0) {
        parts.push(text.slice(start, i));
        return { parts, to: i + 2 };
      }
      i += 2;
    } else if (two === "[[") {
      links++;
      i += 2;
    } else if (two === "]]") {
      links = Math.max(0, links - 1);
      i += 2;
    } else {
      if (text[i] === "|" && depth === 1 && links === 0) {
        parts.push(text.slice(start, i));
        start = i + 1;
      }
      i++;
    }
  }
  return undefined;
}

/** The same name whatever its case, its spaces and its signs: `Hit Adv`, `hitAdv` and `hit_adv` are `hitadv`. */
export const bare = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, "");

function read(parts: string[], from: number, to: number): Template {
  const values: Record<string, string> = {};
  for (const part of parts.slice(1)) {
    const at = part.indexOf("=");
    const name = at < 0 ? "" : part.slice(0, at).trim();
    if (at < 0 || !/^[\w .\-/]{1,40}$/.test(name)) continue;
    const key = bare(name);
    const value = part.slice(at + 1).trim();
    // A name that comes twice, once blank, keeps the value that says something.
    if (value !== "" || values[key] === undefined) values[key] = value;
  }
  return { name: parts[0]!.trim().replace(/_/g, " "), values, from, to };
}

/** Every template of `text` whose name `wanted` takes, in the page's order, those inside another one too. */
export function templatesOf(text: string, wanted: (name: string) => boolean): Template[] {
  const found: Template[] = [];
  for (const open of text.matchAll(/\{\{\s*([^{}|\n]+?)\s*(?=[|}\n])/g)) {
    if (!wanted(open[1]!.replace(/_/g, " "))) continue;
    const whole = cut(text, open.index);
    if (whole) found.push(read(whole.parts, open.index, whole.to));
  }
  return found;
}

/** What an icon stands for, by the name of its template or its picture. A charge is held back or down: the icon after it says where it goes. */
const ICONS: Record<string, string> = {
  d: "2", down: "2", f: "6", right: "6", forward: "6", b: "4", left: "4", back: "4", u: "8", up: "8", n: "5",
  df: "3", downright: "3", db: "1", downleft: "1", uf: "9", upright: "9", ub: "7", upleft: "7",
  qcf: "236", qcb: "214", dp: "623", rdp: "421", hcf: "41236", hcb: "63214", qcd: "236", cb: "[4]", cd: "[2]", 360: "360", r360: "360", 720: "720",
  lp: "LP", mp: "MP", hp: "HP", lk: "LK", mk: "MK", hk: "HK", p: "P", k: "K", pp: "PP", kk: "KK", "3p": "PPP", "3k": "KKK", ppp: "PPP", kkk: "KKK", bl: "BL",
  air: "j.", or: "or", a1: "A1", a2: "A2",
};
const iconOf = (name: string): string | undefined => /^snk([a-d])(\.gif|\.png|$)/i.exec(name)?.[1]?.toUpperCase() ?? ICONS[name.toLowerCase().replace(/\.\w+$/, "").replace(/^(mklk|sc|tk|snk|al)[ _-]?/, "").replace(/ ?\d*px$|22px$/, "").trim()];

/** What the wiki's pictures say, where a page has one in the place of a word: how a move is blocked, and what it does. */
const PICTURES: Record<string, string> = {
  high: "High", mid: "Mid", low: "Low", throw: "Throw", unblockable: "Unblockable", knockdown: "Knockdown", hardknockdown: "Hard knockdown", softknockdown: "Soft knockdown", truesoftknockdown: "Soft knockdown",
  launch: "Launch", sweep: "Sweep", specialcancel: "Special cancel", supercancel: "Super cancel", chaincancel: "Chain cancel", rpdfire: "Rapid fire", startupinv: "Invincible startup", lowerbodyinv: "Lower body invincible",
  upperbodyinv: "Upper body invincible", proj: "Projectile", projectileabsorb: "Absorbs projectiles", projectilereflect: "Reflects projectiles", projnull: "Cancels projectiles", dzzy: "Dizzy", airthrow: "Air throw", counterhit: "Counter hit",
  counter: "Counter", airok: "Air OK", aironly: "Air only", mash: "Mash", mashableicon: "Mash", chargeableicon: "Chargeable", forcedwallbounce: "Wall bounce", rbsbreakshot: "Breakshot",
};
const pictureOf = (file: string): string => {
  const word = PICTURES[bare(file.replace(/\.\w+$/, ""))];
  return iconOf(file) ?? (word ? `\n${word}\n` : "");
};

/** The inputs of Thrill Kill, whose buttons are numbers: `{{TKin|i=f}}{{TKin|i=f}}{{TKin|i=3}}` is `f,f,3`. */
const thrillKill = (value: string): string =>
  value.replace(/(?:\{\{TKin\|[^{}]*\}\}\s*)+/gi, (all) => [...all.matchAll(/\bi=([^|{}]+)/g)].map((m) => m[1]!.trim()).join(","));

/** A small template as text: an icon, a colour, a note under the pointer. One that draws a box, a button or a gallery is nothing. */
function said(inside: string): string {
  const [name = "", ...rest] = inside.split("|").map((s) => s.trim());
  const named = rest.map((r) => /^(\w+)\s*=\s*([\s\S]*)$/.exec(r));
  const shown = named.find((n) => n?.[1] === "text")?.[2];
  if (shown !== undefined) return shown;
  const plain = rest.filter((_, i) => !named[i]);
  if (/button fat|infobox|navbox|ambox|gallery|subnav/i.test(name)) return "";
  if (plain.length === 0) return iconOf(name) ?? (rest.length ? "" : name);
  // "{{Motion|236}}", "{{Icon-SNK|a}}", "{{AL-Button|D}}", "{{sf6-adv|VM|-8}}", "{{Clr|3|j.2H}}": what shows is the last value.
  const last = /tooltip/i.test(name) ? plain[0]! : plain.at(-1)!;
  // Soulcalibur's icons: a button twice is that button held, and `5` stands between two directions of which one is enough.
  if (/^icon-sc$/i.test(name)) return last === "5" ? "_" : last.replace(/^([A-Za-z])\1$/, "($1)").toUpperCase();
  // The flow button of Avatar Legends is D, and no direction.
  if (/^al-button$/i.test(name) && /^f$/i.test(last)) return "D";
  // The buttons of SNK's games and of Soulcalibur are letters, where `b` alone is also a direction.
  if (/^icon|button$/i.test(name) && /^[a-dgks]$/i.test(last)) return last.toUpperCase();
  if (/^(small)?motion|^icon|button$/i.test(name)) return iconOf(last) ?? last.toUpperCase();
  return last;
}

const ENTITIES: Record<string, string> = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&minus;": "-", "&#39;": "'", "&ndash;": "-", "&mdash;": "-", "&infin;": "∞", "&le;": "≤", "&ge;": "≥", "&times;": "×" };

/** A value as plain text: a line for each line of a list, and no markup. */
export function plainOf(value: string): string {
  let text = thrillKill(value)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<gallery[\s\S]*?<\/gallery>/gi, "")
    .replace(/<ref[\s\S]*?(<\/ref>|\/>)/gi, "")
    .replace(/\{\{\{[^{}]*\}\}\}/g, "");
  // The templates from the inside out: each turn takes those that hold none.
  for (let i = 0; i < 6 && text.includes("{{"); i++) text = text.replace(/\{\{([^{}]*)\}\}/g, (_, inside: string) => said(inside));
  // A template that the page never closed well: its text is what shows.
  text = text.replace(/\{\{tooltip\s*\|text=([^|]*)\|[\s\S]*$/i, "$1");
  return text
    .replace(/\[\[(?:File|Image):([^|\]]+)[^\]]*\]\]/gi, (_, file: string) => pictureOf(file))
    .replace(/\[\[Category:[^\]]*\]\]/gi, "")
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\[https?:\/\/\S+ ([^\]]+)\]/g, "$1")
    .replace(/<\/?br\s*\/?>?/gi, "\n")
    .replace(/<\/?[a-z][^<>]*>/gi, "")
    .replace(/'{2,}/g, "")
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (e, code: string) => {
      const at = /^x/i.test(code) ? parseInt(code.slice(1), 16) : Number(code);
      return at > 0 && at < 0x110000 ? String.fromCodePoint(at) : e;
    })
    .replace(/&[a-z]+;/gi, (e) => ENTITIES[e.toLowerCase()] ?? e)
    .split("\n")
    .map((line) => line.replace(/^[\s*:;#]+/, "").replace(/\s+/g, " ").trim())
    .filter((line) => line !== "" && line !== ",")
    .join("\n");
}

export type Heading = { at: number; level: number; text: string };

/** The headings that a reader of the page sees. The wiki hides one over many moves, as the target of a link: those are left out. */
export function headingsOf(text: string): Heading[] {
  return [...text.matchAll(/^(={2,6})\s*(.+?)\s*\1\s*$/gm)].flatMap((m) => {
    if (/invisible-header|visibility:\s*hidden/i.test(m[2]!)) return [];
    const words = plainOf(m[2]!).replace(/\n/g, " ");
    return words === "" ? [] : [{ at: m.index, level: m[1]!.length, text: words }];
  });
}
