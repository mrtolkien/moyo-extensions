// The pictures that a card carries: a component reaches no host, so they travel with the message, 4 at most and 200 KB each. A
// champion's square and an item's picture go as they are. The small icons, up to 60 of them in a match, go as one sheet.
import { Image, OffscreenCanvas, platform } from "nsh";
import type { Sheet } from "./facts";
import { get } from "./net";

/** The most bytes of a card's picture. */
const MOST = 200 * 1024;

/** The bytes as base64. */
export function base64Of(buffer: ArrayBuffer): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = new Uint8Array(buffer);
  const out: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out.push(alphabet[(n >> 18) & 63]! + alphabet[(n >> 12) & 63]! + (i + 1 < bytes.length ? alphabet[(n >> 6) & 63]! : "=") + (i + 2 < bytes.length ? alphabet[n & 63]! : "="));
  }
  return out.join("");
}

/** The kind of a picture, by its first bytes: some hosts say it wrong. */
function kindOf(bytes: Uint8Array): string | undefined {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpeg";
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57) return "webp";
  return undefined;
}

/** `made`, or none when it fails or takes longer than `ms`. */
export const within = <T>(made: Promise<T>, ms: number): Promise<T | undefined> =>
  new Promise((done) => {
    const timer = setTimeout(() => done(undefined), Math.max(0, ms));
    made.then(
      (value) => (clearTimeout(timer), done(value)),
      () => (clearTimeout(timer), done(undefined)),
    );
  });

const got = new Map<string, Promise<string | undefined>>();

/** The picture at `url` as a `data:` address, or none when it does not come or is no picture. */
export function picture(url: string): Promise<string | undefined> {
  const known = got.get(url);
  if (known) return known;
  const made = get(url, async (answer) => {
    const buffer = await answer.arrayBuffer();
    const kind = kindOf(new Uint8Array(buffer));
    return kind && buffer.byteLength <= MOST ? `data:image/${kind};base64,${base64Of(buffer)}` : undefined;
  }).catch(() => (got.delete(url), undefined));
  got.set(url, made);
  return made;
}

/** How many icons a row of a sheet holds. */
export const ACROSS = 10;
/** The sides that an icon is drawn at, in pixels, until the sheet holds `MOST`: 48 is twice the 24 points that a row shows. */
const SIDES = [56, 48, 40, 32];

/**
 * The picture at `url` as a canvas draws it: the platforms draw an address that is loaded already, and macOS draws nothing for a
 * `data:` one. A page draws the bytes instead: a picture of another host would lock its canvas.
 */
const drawable = (url: string): Promise<string | undefined> => (platform.os === "web" ? picture(url) : Image.prefetch(url).then(() => url));

/** The pictures at `urls` on one sheet, in their order, or none where the platform draws no canvas. One that did not come leaves its place empty. `cut` is the part of each side that is left out: a champion's square carries a dark border. */
export async function sheetOf(urls: readonly string[], ms: number, cut = 0): Promise<{ src: string; count: number; across: number } | undefined> {
  if (urls.length === 0) return undefined;
  const end = Date.now() + ms;
  const icons = await Promise.all(urls.map((url) => within(drawable(url), ms)));
  if (icons.every((icon) => icon === undefined)) return undefined;
  const across = Math.min(ACROSS, urls.length);
  try {
    for (const side of SIDES) {
      const canvas = new OffscreenCanvas(across * side, Math.ceil(urls.length / across) * side);
      const cx = canvas.getContext("2d");
      icons.forEach((icon, i) => {
        if (!icon) return;
        const [x, y] = [(i % across) * side, Math.floor(i / across) * side];
        cx.save();
        cx.beginPath();
        cx.rect(x, y, side, side);
        cx.clip();
        cx.drawImage(icon, x - side * cut, y - side * cut, side * (1 + 2 * cut), side * (1 + 2 * cut));
        cx.restore();
      });
      const drawn = await within(canvas.convertToBlob({ scale: 1 }).then((blob) => blob.arrayBuffer()), Math.max(700, end - Date.now()));
      if (!drawn) return undefined;
      if (drawn.byteLength <= MOST) return { src: `data:image/png;base64,${base64Of(drawn)}`, count: urls.length, across };
    }
  } catch {}
  return undefined;
}

/** The pictures of a card as they are gathered: each sheet then knows its own place. */
export class Pictures {
  readonly all: string[] = [];
  add(src: string | undefined): void {
    if (src) this.all.push(src);
  }
  sheet(made: { src: string; count: number; across: number } | undefined): Sheet | undefined {
    if (!made) return undefined;
    this.all.push(made.src);
    return { at: this.all.length - 1, count: made.count, across: made.across };
  }
}
