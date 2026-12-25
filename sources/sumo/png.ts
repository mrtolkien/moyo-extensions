// Where the ink is in one of the site's name pictures. The site centres each ring name in a box of one size, whatever its length, and
// the canvas gives no pixels back: this reads them from the file, so that a name can stand against its photo as written words do.

const LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LENGTH_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DISTANCES = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DISTANCE_BITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

type Codes = { counts: number[]; symbols: number[] };

function codesOf(lengths: number[]): Codes {
  const counts = new Array<number>(16).fill(0);
  for (const n of lengths) counts[n]!++;
  counts[0] = 0;
  const from = [0, 0];
  for (let i = 1; i < 15; i++) from[i + 1] = from[i]! + counts[i]!;
  const symbols: number[] = [];
  lengths.forEach((n, symbol) => {
    if (n) symbols[from[n]!++] = symbol;
  });
  return { counts, symbols };
}

/** The `size` bytes that `data` holds, compressed as RFC 1951 says. Throws on data that is broken or gives another size. */
export function inflate(data: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let at = 0;
  let end = 0;
  let held = 0;
  let holds = 0;
  const bits = (n: number): number => {
    while (holds < n) {
      if (at >= data.length) throw new Error("The data ends early");
      held |= data[at++]! << holds;
      holds += 8;
    }
    const value = held & ((1 << n) - 1);
    held >>>= n;
    holds -= n;
    return value;
  };
  const symbol = (codes: Codes): number => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let n = 1; n < 16; n++) {
      code |= bits(1);
      const count = codes.counts[n]!;
      if (code - count < first) return codes.symbols[index + code - first]!;
      index += count;
      first = (first + count) << 1;
      code <<= 1;
    }
    throw new Error("No such code");
  };
  for (let last = 0; !last; ) {
    last = bits(1);
    const kind = bits(2);
    if (kind === 3) throw new Error("No such block");
    if (kind === 0) {
      held = holds = 0;
      const length = data[at]! | (data[at + 1]! << 8);
      if (end + length > size) throw new Error("Too long");
      out.set(data.subarray(at + 4, at + 4 + length), end);
      at += 4 + length;
      end += length;
      continue;
    }
    let words: Codes;
    let distances: Codes;
    if (kind === 1) {
      words = codesOf(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)));
      distances = codesOf(new Array<number>(30).fill(5));
    } else {
      const [some, others, orders] = [bits(5) + 257, bits(5) + 1, bits(4) + 4];
      const small = new Array<number>(19).fill(0);
      for (let i = 0; i < orders; i++) small[ORDER[i]!] = bits(3);
      const how = codesOf(small);
      const lengths: number[] = [];
      while (lengths.length < some + others) {
        const s = symbol(how);
        if (s < 16) lengths.push(s);
        else {
          const value = s === 16 ? (lengths.at(-1) ?? 0) : 0;
          for (let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); n > 0; n--) lengths.push(value);
        }
      }
      words = codesOf(lengths.slice(0, some));
      distances = codesOf(lengths.slice(some));
    }
    for (let s = symbol(words); s !== 256; s = symbol(words)) {
      if (s < 256) {
        out[end++] = s;
        continue;
      }
      const length = LENGTHS[s - 257]! + bits(LENGTH_BITS[s - 257]!);
      const d = symbol(distances);
      const back = DISTANCES[d]! + bits(DISTANCE_BITS[d]!);
      if (back > end || end + length > size) throw new Error("Out of the data");
      for (let i = 0; i < length; i++, end++) out[end] = out[end - back]!;
    }
  }
  if (end !== size) throw new Error("Too short");
  return out;
}

/** The faintest ink that counts, of 255. */
const INK = 40;

/** The first column with ink, and how many columns the ink spans. None for a file of another kind than the site's: 8-bit RGBA, not interlaced. */
export function inkOf(file: ArrayBuffer): { left: number; width: number } | undefined {
  const bytes = new Uint8Array(file);
  const number = (i: number) => ((bytes[i]! << 24) | (bytes[i + 1]! << 16) | (bytes[i + 2]! << 8) | bytes[i + 3]!) >>> 0;
  if (bytes.length < 33 || number(0) !== 0x89504e47) return undefined;
  const [width, height] = [number(16), number(20)];
  if (bytes[24] !== 8 || bytes[25] !== 6 || bytes[28] !== 0 || width * height > 100_000) return undefined;
  const parts: Uint8Array[] = [];
  for (let i = 8; i + 8 <= bytes.length; i += 12 + number(i)) if (number(i + 4) === 0x49444154) parts.push(bytes.subarray(i + 8, i + 8 + number(i)));
  const data = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let to = 0;
  for (const part of parts) {
    data.set(part, to);
    to += part.length;
  }
  try {
    const line = width * 4 + 1;
    // Two bytes of zlib's own come first.
    const raw = inflate(data.subarray(2), line * height);
    // A PNG's filters work on each channel alone: the ink is in the fourth.
    let above = new Uint8Array(width);
    let [first, last] = [width, -1];
    for (let y = 0; y < height; y++) {
      const filter = raw[y * line]!;
      const row = new Uint8Array(width);
      for (let x = 0; x < width; x++) {
        const [a, b, c] = [x ? row[x - 1]! : 0, above[x]!, x ? above[x - 1]! : 0];
        const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
        const guess = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        row[x] = raw[y * line + 4 + x * 4]! + guess;
        if (row[x]! > INK) {
          if (x < first) first = x;
          if (x > last) last = x;
        }
      }
      above = row;
    }
    return last < 0 ? undefined : { left: first, width: last - first + 1 };
  } catch {
    return undefined;
  }
}
