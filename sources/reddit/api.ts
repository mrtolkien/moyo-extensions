// What Reddit gives of the post or the comment at an address. Reddit's own API takes no new app since 2026-10-31, and its `.json`
// pages refuse every request with no account. Its page for other sites (`embed.reddit.com`) still answers, so the writer's device
// reads that one, as they write the link: a reader's device asks nothing.
import { Image, OffscreenCanvas } from "nsh";
import { commentOf, isShare, languageOf, type Named, namedBy, pageOf, type Pictures, postOf, type Read } from "./page";
import type { Shown, Thread } from "./thread";

/** When the card goes without what did not come, in milliseconds: Moyo stops the hidden run after 10 seconds. */
const PATIENCE = 8000;

/** The part of it that the words have: the pictures come after them. */
const WORDS_PATIENCE = 6000;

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

/** The card's values and its pictures, the post's or the comment's own first. `covered` leaves out what Reddit covers of a post. None when Reddit shows it to nobody without an account. */
export async function fetchThread(url: string, covered = false): Promise<{ thread: Thread; pictures: string[] } | undefined> {
  const end = Date.now() + PATIENCE;
  const signal = AbortSignal.timeout(PATIENCE);
  const words = Date.now() + WORDS_PATIENCE;
  const within = <T>(ask: Promise<T | undefined>, until: number) => orNone(ask, Math.max(0, until - Date.now()));
  const text = (address: string) => within(fetch(address, { signal }).then(async (a) => (a.ok ? await a.text() : undefined)), words);

  const named = isShare(url) ? await within(namedByShare(url, signal), words) : namedBy(url);
  if (!named) return undefined;
  const html = await text(pageOf(named));
  if (!html) return undefined;
  if (named.comment) {
    const read = commentOf(html, named.comment);
    return read && withPictures(read.comment, read.pictures, (ask) => within(ask, end), signal);
  }
  const first = postOf(html);
  const read = first && (await asWritten(named, first, text));
  if (!read) return undefined;
  const hides = covered && !read.post.adult && (read.pictures.picture !== undefined || read.post.body.length > 0);
  const post = hides ? { ...read.post, body: [], covered: true } : read.post;
  return withPictures(post, hides ? { ...read.pictures, picture: undefined } : read.pictures, (ask) => within(ask, end), signal);
}

/** Where an address that Reddit's apps share leads: Reddit answers it with a redirect, which names the post. */
async function namedByShare(url: string, signal: AbortSignal): Promise<Named | undefined> {
  const answer = await fetch(url.replace(/^https:\/\/reddit\.com/, "https://www.reddit.com"), { redirect: "manual", signal });
  const to = answer.headers.get("location");
  return to ? namedBy(new URL(to, "https://www.reddit.com").href) : undefined;
}

/**
 * The post in its writer's own words, with its community's icon. Reddit translates a post into the language that the page is asked in,
 * English at first, and says so. The post's address keeps its first title, whose language the page is then asked in. When that
 * language cannot be told, the title comes from Reddit's oEmbed, which never translates, and the translated text is left out.
 */
async function asWritten(named: Named, first: Read, text: (address: string) => Promise<string | undefined>): Promise<Read> {
  const place = named.place ?? namedBy(first.address)?.place;
  const slug = /\/comments\/[^/]+\/([^/?]*)/.exec(first.address)?.[1] ?? "";
  const language = first.translated ? languageOf(unescaped(slug).replaceAll("_", " ")) : undefined;
  let read = first;
  if (place !== named.place || language) {
    const html = await text(pageOf({ ...named, ...(place ? { place } : {}) }, language));
    const again = html ? postOf(html) : undefined;
    if (again) read = again;
    // The icon of the first page is another community's.
    else if (place !== named.place) read = { ...first, pictures: { ...first.pictures, icon: undefined } };
  }
  if (!read.translated) return read;
  const said = await text(`https://www.reddit.com/oembed?url=${encodeURIComponent(read.address.split("?")[0]!)}`);
  const title = titleIn(said);
  return title ? { ...read, post: { ...read.post, title, body: [] } } : read;
}

function unescaped(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

function titleIn(answer: string | undefined): string | undefined {
  try {
    const title = (JSON.parse(answer ?? "{}") as { title?: unknown }).title;
    return typeof title === "string" && title ? title.slice(0, 300) : undefined;
  } catch {
    return undefined;
  }
}

/** The hosts of the manifest that give an icon. A person with no picture of their own has their first letter instead. */
const ICONS = /^https:\/\/(styles\.redditmedia\.com|b\.thumbs\.redditmedia\.com|(preview|i)\.redd\.it)\//;

async function withPictures(thread: Thread, from: Pictures, within: (ask: Promise<Picture | undefined>) => Promise<Picture | undefined>, signal: AbortSignal): Promise<{ thread: Thread; pictures: string[] }> {
  // Everyone in the chat sees a card's picture without a press, so an adult post goes without any.
  const adult = thread.is === "post" && thread.adult;
  const [own, icon] = await Promise.all([
    from.picture && !adult ? within(firstThatFits(from.picture, signal)) : undefined,
    from.icon && ICONS.test(from.icon) && !adult ? within(firstThatFits([from.icon], signal)) : undefined,
  ]);
  const pictures = [own, icon].flatMap((p) => (p ? [p.src] : []));
  const shown: Shown | undefined = own && {
    at: 0,
    ratio: own.height > 0 ? Math.round((own.width / own.height) * 100) / 100 : 1.5,
    ...(from.of ? { of: from.of } : {}),
    ...(from.video !== undefined ? { video: from.video } : {}),
    ...(thread.is === "post" && /youtube\.com$/.test(thread.site ?? "") && Math.abs(own.width / own.height - 4 / 3) < 0.02 ? { barred: true } : {}),
  };
  return { thread: { ...thread, ...(shown ? { picture: shown } : {}), ...(icon ? { icon: own ? 1 : 0 } : {}) }, pictures };
}

type Picture = { src: string; width: number; height: number };

/** The most bytes of a card's picture, which travels as a file of the message. */
const MOST_PICTURE = 200 * 1024;

/** The widths that a picture is drawn again at, in pixels, until it holds `MOST_PICTURE`. */
const WIDTHS = [960, 640, 400];

/** The first image of `addresses`, the widest first, that a card can carry. When none can, the last one is drawn again smaller. */
async function firstThatFits(addresses: string[], signal: AbortSignal): Promise<Picture | undefined> {
  let large: string | undefined;
  for (const address of addresses) {
    const answer = await fetch(address, { headers: { Accept: "image/webp,image/png,image/jpeg" }, signal }).catch(() => undefined);
    const type = answer?.headers.get("content-type")?.split(";")[0] ?? "";
    if (!answer?.ok || !/^image\/(png|jpeg|webp)$/.test(type)) continue;
    const bytes = await answer.arrayBuffer();
    const src = `data:${type};base64,${base64Of(bytes)}`;
    if (bytes.byteLength <= MOST_PICTURE) return { src, ...(await sizeOf(src)) };
    large = src;
  }
  return large ? smaller(large) : undefined;
}

const sizeOf = (src: string): Promise<{ width: number; height: number }> => Image.getSize(src).catch(() => ({ width: 0, height: 0 }));

/** The image drawn again until it fits, or none where the platform draws no canvas. */
async function smaller(src: string): Promise<Picture | undefined> {
  const { width, height } = await sizeOf(src);
  if (width === 0) return undefined;
  try {
    for (const most of WIDTHS) {
      const by = Math.min(1, most / Math.max(width, height));
      const canvas = new OffscreenCanvas(Math.round(width * by), Math.round(height * by));
      canvas.getContext("2d").drawImage(src, 0, 0, canvas.width, canvas.height);
      const drawn = await (await canvas.convertToBlob({ scale: 1 })).arrayBuffer();
      if (drawn.byteLength <= MOST_PICTURE) return { src: `data:image/png;base64,${base64Of(drawn)}`, width, height };
    }
  } catch {}
  return undefined;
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
