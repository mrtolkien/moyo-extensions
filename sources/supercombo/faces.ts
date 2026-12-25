// The portraits of a game's characters, from the game's own page on the wiki: its grid of characters links each one through its picture. The
// page is read as the wiki draws it, since every game writes its grid in another way; a new character then comes with no new version.
import type { Fighter } from "./games";

/** A portrait: its file under the wiki's `/images/`, and its shape. */
export type Face = { file: string; width: number; height: number };
/** The portraits of a game, by the character's name. */
export type Faces = Record<string, Face>;

const NAMED: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">" };
const plain = (s: string): string => s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, ten: string, hex: string, name: string) => (ten ? String.fromCodePoint(Number(ten)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : (NAMED[name] ?? all)));
const attribute = (tag: string, name: string): string => plain(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? "");
const decoded = (s: string): string => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** A name by its letters alone: the grid may write `E.Honda` for the page `E. Honda`. */
const letters = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** The name before its brackets: `Akuma (Gouki)`. */
const short = (name: string): string => letters(name.replace(/\s*\([^)]*\)\s*$/, ""));

/** The pictures that link to a page under `prefix`, by the name that the link gives. */
function linked(html: string, prefix: string): Map<string, Face> {
  const found = new Map<string, Face>();
  for (const [, link, , image] of html.matchAll(/<a\b([^>]*)>((?:(?!<\/a>|<img\b)[\s\S])*)<img\b([^>]*)>/g)) {
    const title = decoded(attribute(link!, "href")).replace(/^(?:https?:\/\/[^/]+)?\/w(?:iki)?\//, "").replace(/[#?].*$/, "").replace(/_/g, " ");
    if (!title.startsWith(`${prefix}/`)) continue;
    const name = title.slice(prefix.length + 1).split("/")[0]!.trim();
    const [width, height] = [Number(attribute(image!, "width")), Number(attribute(image!, "height"))];
    // The copy for a sharp screen, where the wiki has one: twice the size that its page draws.
    const src = attribute(image!, "srcset").split(/,\s+/).find((s) => / 2x$/.test(s))?.replace(/ 2x$/, "") || attribute(image!, "src");
    const file = /^(?:https?:\/\/[^/]+)?\/images\/(.+)$/.exec(src)?.[1];
    // A tile that stands for a character still to be drawn is no portrait; the page may hold the true one further on.
    if (file && !/_Random(_Face)?\.|Emptyface/i.test(file) && width > 0 && height > 0 && !found.has(name)) found.set(name, { file, width, height });
  }
  return found;
}

/** The portraits of `fighters` on the page `html` of the game whose titles start with `prefix`. */
export function facesOn(html: string, prefix: string, fighters: Fighter[]): Faces {
  const all = [...linked(html, prefix)];
  return Object.fromEntries(
    fighters.flatMap(({ name }) => {
      const face = (all.find(([n]) => n === name) ?? all.find(([n]) => letters(n) === letters(name)) ?? all.find(([n]) => short(n) === short(name)))?.[1];
      return face ? [[name, face]] : [];
    }),
  );
}

/** How wide a game's portraits are for their height, for a cell that cuts none of them at its sides: a square at least. */
export function shapeOf(faces: Faces): number {
  const all = Object.values(faces).map((f) => f.width / f.height).sort((x, y) => x - y);
  return Math.min(1.8, Math.max(1, all[Math.floor(all.length / 2)] ?? 1));
}

/** The two pictures whose face is not at the top, and the share of the height that stands above it. */
const LOW: readonly (readonly [file: string, share: number])[] = [["TFA_Cool_Portrait", 0.3], ["WW7_tesse_CSS", 0.25]];

/** Where a portrait is drawn in a box of `width` by `height` points: it fills the box, and a tall one shows its top, where the face is. `caption` is the share of its height, at its foot, that holds the name: the box would cut the word, so it shows none of it. */
export function placed(face: Face, box: { width: number; height: number }, caption = 0): { left: number; top: number; width: number; height: number } {
  const by = Math.max(box.width / face.width, box.height / (face.height * (1 - caption)));
  const [width, height] = [face.width * by, face.height * by];
  const low = LOW.find(([file]) => face.file.includes(file))?.[1] ?? 0;
  return { left: (box.width - width) / 2, top: caption > 0 || height > width ? 0 - height * low : (box.height - height) / 2, width, height };
}

/** One or two letters for a character with no portrait. */
export const initials = (name: string): string => (name.match(/[\p{L}\p{N}]+/gu) ?? ["?"]).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
