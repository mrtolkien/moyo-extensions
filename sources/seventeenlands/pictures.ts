// Many small pictures in few files. A card in a chat takes four pictures, while a pack holds 15 cards and a deck about 28, so the
// small pictures of a pack travel in one WebP file. A WebP is a list of named chunks, and a reader skips the ones that it has no
// use for: the first card is the file's own picture, and each other card is a whole small WebP in a chunk named `CARD`. So the
// file is a valid picture everywhere, nothing is encoded again, and Moyo sends it as it is. Each part starts at a multiple of
// three bytes, so a component cuts a card out of the base64 text and never decodes it. This file fetches nothing.

/** Where a card's picture is: the file that holds it, and the first and the last characters of its base64 there. */
export type Place = [file: number, from: number, to: number];

/** What Moyo takes: four pictures in a card, each of 200 KB at most. */
const FILES = 4;
const MOST = 200 * 1024;

/** A chunk's name and size, and the byte that puts what follows at a multiple of three. */
const HEAD = 9;
const START = "data:image/webp;base64,";

/** The bytes as base64. */
export function base64Of(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += alphabet[(n >> 18) & 63]! + alphabet[(n >> 12) & 63]! + (i + 1 < bytes.length ? alphabet[(n >> 6) & 63]! : "=") + (i + 2 < bytes.length ? alphabet[n & 63]! : "=");
  }
  return out;
}

const up = (n: number, to: number): number => Math.ceil(n / to) * to;

/** Whether the bytes are one whole WebP, which `packed` can hold: its own size says where it ends. */
export function isWebp(bytes: Uint8Array): boolean {
  const word = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  return bytes.length > 20 && word(0) === "RIFF" && word(8) === "WEBP" && new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true) + 8 === bytes.length;
}

/** The files that hold `pictures`, and the place of each in them: none for one that did not come, or that no file has room for. */
export function packed(pictures: (Uint8Array | undefined)[]): { files: string[]; places: (Place | undefined)[] } {
  const files: { parts: Uint8Array[]; size: number }[] = [];
  const places = pictures.map((picture): Place | undefined => {
    if (!picture) return undefined;
    // An even number of bytes, as each chunk has, and a multiple of three.
    const size = up(HEAD + picture.length, 6);
    let file = files.at(-1);
    if (!file || file.size + size > MOST) {
      if (files.length === FILES || picture.length + 12 > MOST) return undefined;
      // The file's own picture, and an empty chunk after it that ends at a multiple of six.
      const first = new Uint8Array(up(picture.length + 8, 6));
      first.set(picture);
      chunk(first, picture.length, "FILL", first.length - picture.length - 8);
      files.push((file = { parts: [first], size: first.length }));
      return [files.length - 1, 0, -1];
    }
    const part = new Uint8Array(size);
    chunk(part, 0, "CARD", size - 8);
    part.set(picture, HEAD);
    const from = ((file.size + HEAD) / 3) * 4;
    file.parts.push(part);
    file.size += size;
    return [files.length - 1, from, from + Math.ceil(picture.length / 3) * 4];
  });
  return {
    files: files.map(({ parts, size }) => {
      new DataView(parts[0]!.buffer).setUint32(4, size - 8, true);
      return START + parts.map(base64Of).join("");
    }),
    // The file's own picture is drawn as the whole file.
    places,
  };
}

function chunk(bytes: Uint8Array, at: number, name: string, size: number): void {
  for (let i = 0; i < 4; i += 1) bytes[at + i] = name.charCodeAt(i);
  new DataView(bytes.buffer).setUint32(at + 4, size, true);
}

/** The picture at `place`, as an address that an `Image` draws. */
export function pictureAt(files: readonly string[], place: Place | undefined): string | undefined {
  const file = place && files[place[0]];
  if (!file) return undefined;
  const [, from, to] = place;
  return to < 0 ? file : START + file.slice(file.indexOf(",") + 1).slice(from, to);
}
