// A move as a chat card: its values, and its pictures as files of the message. A member's component reaches nothing, so whatever shows in the
// card travels with it: the move's picture (a GIF as the sheet of its frames) and the picture of its hitboxes. A video is too large to
// travel: the card links it, and the pane plays it.
import { shareCard } from "moyo/kit";
import { fetchBytes, fetchShown, HOST, type Shown } from "./api";
import type { Face } from "./faces";
import type { Game } from "./games";
import { readGif, sheetOf } from "./gif";
import { logoOf } from "./logos";
import { type CardMedia, type CardProps, type Move, titleOf } from "./moves";

/** The most bytes of a card's picture, and the most of a GIF that is read whole. */
const MOST_PICTURE = 200 * 1024;
const MOST_GIF = 4 * 1024 * 1024;
/** The most bytes of the values: Moyo takes 8 KB. */
const MOST_PROPS = 7600;

const base64 = (bytes: Uint8Array): string => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(text);
};

/** The kind that the bytes say, whatever the file's name. */
const kindOf = (b: Uint8Array): "png" | "jpeg" | "webp" | "gif" | undefined =>
  b[0] === 0x89 && b[1] === 0x50 ? "png" : b[0] === 0xff && b[1] === 0xd8 ? "jpeg" : b[0] === 0x52 && b[8] === 0x57 ? "webp" : b[0] === 0x47 && b[1] === 0x49 ? "gif" : undefined;

/** A picture small enough to travel: the wiki's copy of 300 points, or a narrower one. */
async function small(shown: Shown): Promise<string | undefined> {
  const urls = [shown.url, ...(shown.url.includes("/300px-") ? [200, 150].map((w) => shown.url.replace("/300px-", `/${w}px-`)) : [])];
  for (const url of urls) {
    const bytes = await fetchBytes(url).catch(() => undefined);
    const kind = bytes && kindOf(bytes);
    if (bytes && kind && kind !== "gif" && bytes.length <= MOST_PICTURE) return `data:image/${kind};base64,${base64(bytes)}`;
  }
  return undefined;
}

/** `still` is the address of a GIF that travels as its first picture alone. */
type Travel = { pictures: string[]; media: CardMedia[]; still?: string };

/** The pictures of a move that travel: the first that shows the move, and the first of its hitboxes. */
export async function picturesFor(move: Move): Promise<Travel> {
  const out: Travel = { pictures: [], media: [] };
  const add = (picture: string): number => {
    const had = out.pictures.indexOf(picture);
    return had >= 0 ? had : out.pictures.push(picture) - 1;
  };
  let first: string | undefined;
  for (const [is, names] of [["move", move.pictures], ["boxes", move.boxes]] as const) {
    const shown = names ? (await fetchShown(names).catch(() => [])).find((s) => s.is !== "video") : undefined;
    // Some pages name one file for both: a button from it to itself would change nothing.
    if (!shown || shown.file === first) continue;
    first ??= shown.file;
    const size = { width: shown.width ?? 300, height: shown.height ?? 300 };
    if (shown.is === "picture") {
      const picture = await small(shown);
      if (picture) out.media.push({ is, ...size, at: add(picture) });
      continue;
    }
    const bytes = await fetchBytes(shown.url).catch(() => undefined);
    const made = bytes && (await sheetOf(bytes, MOST_PICTURE, bytes.length > MOST_GIF ? 1 : undefined));
    if (!made) continue;
    const moves = made.ms.length > 1;
    // A still comes first: a member with no component sees it on the plain card. A card takes four pictures, so no other GIF brings one.
    const still = moves && out.pictures.length > 0 ? -1 : add(`data:image/png;base64,${base64(made.still)}`);
    if (!moves && is === "move" && (readGif(bytes)?.frames.length ?? 0) > 1) out.still = shown.url;
    out.media.push({ is, ...size, at: moves ? add(`data:image/png;base64,${base64(made.sheet)}`) : still, ...(moves ? { ms: made.ms } : {}) });
  }
  return out;
}

/** A logo or a portrait as a picture that travels: a GIF as its first picture. */
async function stillFrom(url: string): Promise<string | undefined> {
  const bytes = await fetchBytes(url).catch(() => undefined);
  const kind = bytes && kindOf(bytes);
  if (!bytes || !kind) return undefined;
  const png = kind === "gif" ? (await sheetOf(bytes, MOST_PICTURE, 1))?.still : bytes;
  return png && png.length <= MOST_PICTURE ? `data:image/${kind === "gif" ? "png" : kind};base64,${base64(png)}` : undefined;
}

/** The most pictures that a card takes. */
const MOST_PICTURES = 4;

/** The card's pictures: the move's own, then the character's portrait and the game's logo. A moving GIF with hitboxes leaves room for one more:
 * its still then stays out, and the hitboxes come first, for the member who has no component and sees the first picture alone. */
export function together(travel: Travel, face?: string, logo?: string): { pictures: string[]; media: CardMedia[]; face?: number; logo?: number } {
  let { pictures, media } = travel;
  const boxes = media[1];
  if (face && logo && pictures.length + 2 > MOST_PICTURES && media[0]?.ms && boxes && !boxes.ms) {
    pictures = [pictures[boxes.at]!, pictures[media[0].at]!];
    media = [{ ...media[0], at: 1 }, { ...boxes, at: 0 }];
  }
  const out: { pictures: string[]; media: CardMedia[]; face?: number; logo?: number } = { pictures: [...pictures], media };
  if (face && out.pictures.length < MOST_PICTURES) out.face = out.pictures.push(face) - 1;
  if (logo && out.pictures.length < MOST_PICTURES) out.logo = out.pictures.push(logo) - 1;
  return out;
}

const bytesOf = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

/** The values of a card, cut to what a card may hold: the notes first, then the last facts. */
export function propsOf(game: Game, who: string, move: Move, media: CardMedia[], beside: Pick<CardProps, "face" | "logo" | "count"> = {}): CardProps {
  const { pictures: _pictures, boxes: _boxes, ...rest } = move;
  const props: CardProps = { game: game.name, ...(game.short ? { short: game.short } : {}), who, move: rest, ...(media.length ? { media } : {}), ...beside };
  for (let most = 2400; bytesOf(props) > MOST_PROPS && most >= 150; most /= 2) if ((move.notes?.length ?? 0) > most) props.move = { ...rest, notes: `${move.notes!.slice(0, most).replace(/\s+\S*$/, "")}…` };
  while (bytesOf(props) > MOST_PROPS && (props.move.more?.length ?? 0) > 0) props.move = { ...props.move, more: props.move.more!.slice(0, -1) };
  return props;
}

/** Puts a move in the draft of a chat: the one in use, or with `pick` the one that the person chooses. `face` is the character's portrait. */
export async function shareMove(game: Game, who: string, move: Move, page: string, face?: Face, pick = false): Promise<void> {
  const file = logoOf(game);
  const [travel, portrait, logo, shown] = await Promise.all([picturesFor(move), face ? stillFrom(`https://${HOST}/images/${face.file}`) : undefined, file ? stillFrom(file.url) : undefined, move.pictures ? fetchShown(move.pictures).catch(() => []) : []]);
  const { still } = travel;
  const { pictures, media, ...at } = together(travel, portrait, logo);
  const beside: Pick<CardProps, "face" | "logo" | "count"> = pictures.length > 0 ? { count: pictures.length } : {};
  if (face && at.face !== undefined) beside.face = { ...face, at: at.face, ...(game.caption ? { caption: game.caption } : {}) };
  if (file && at.logo !== undefined) beside.logo = { width: file.width, height: file.height, cut: file.cut, ...(file.light ? { light: true } : {}), at: at.logo };
  const video = shown.find((s) => s.is === "video");
  const fact = (name: string, value: string | undefined) => (value ? [{ name, value }] : []);
  await shareCard({
    title: `${who}: ${titleOf(move)}`,
    text: `${game.name} · ${move.input}`,
    // A member who did not agree to the component sees these on the plain card.
    facts: [...fact("Startup", move.startup), ...fact("On hit", move.hit), ...fact("On block", move.block), ...fact("Advantage", move.advantage), ...fact("Damage", move.damage)].slice(0, 4),
    links: [...(video ? [{ text: "Play video", url: video.url }] : still ? [{ text: "See it move", url: still }] : []), { text: `${who} on SuperCombo`, url: page }],
    ...(pictures.length > 0 ? { picture: pictures[0]!, pictures } : {}),
    colour: "accent",
    component: "move",
    props: propsOf(game, who, move, media, beside),
    fullWidth: true,
    ...(pick ? { pick: true } : {}),
  });
}
