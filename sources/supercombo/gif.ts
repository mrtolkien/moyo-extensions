// A GIF as a sheet of its frames, one under another in a PNG: a card's pictures may be a PNG, a JPEG or a WebP alone, so a GIF travels
// this way, and the component shows one frame of the sheet after another. A GIF that is too large gives fewer frames, then smaller ones.

export type Sheet = {
  /** Every frame, and the first one alone, as PNGs. */
  sheet: Uint8Array;
  still: Uint8Array;
  width: number;
  height: number;
  /** How long each frame shows, in milliseconds. */
  ms: number[];
};

/** The most points that a sheet draws: what a device makes in about a second. */
const MOST_POINTS = 900_000;
const MOST_FRAMES = 60;
/** The most points of a GIF that stay in memory between two sizes of its sheet. */
const MOST_KEPT = 30_000_000;

/** Lets the app draw between two steps of a long piece of work: a view may not work for more than 2 seconds in one go. */
const breathe = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

type Frame = { left: number; top: number; width: number; height: number; interlaced: boolean; clear: number; dispose: number; ms: number; colours: Uint8Array; data: Uint8Array; bits: number; points?: Uint8Array; keep?: boolean };
type Gif = { width: number; height: number; frames: Frame[] };

/** The frames of a GIF, their points not yet read; none when the bytes are no whole GIF. */
export function readGif(bytes: Uint8Array): Gif | undefined {
  if (bytes.length < 13 || String.fromCharCode(...bytes.subarray(0, 3)) !== "GIF") return undefined;
  const word = (i: number) => bytes[i]! | (bytes[i + 1]! << 8);
  const [width, height] = [word(6), word(8)];
  if (width === 0 || height === 0) return undefined;
  let at = 13;
  const table = (flags: number): Uint8Array => {
    const size = 3 * (1 << ((flags & 7) + 1));
    at += size;
    return bytes.subarray(at - size, at);
  };
  const shared = bytes[10]! & 0x80 ? table(bytes[10]!) : new Uint8Array(0);
  /** The data of the blocks at `at`, joined. */
  const blocks = (): Uint8Array => {
    const from = at;
    let size = 0;
    while (at < bytes.length && bytes[at] !== 0) {
      size += bytes[at]!;
      at += bytes[at]! + 1;
    }
    at++;
    const all = new Uint8Array(size);
    for (let i = from, to = 0; to < size && i < bytes.length; i += bytes[i]! + 1) {
      all.set(bytes.subarray(i + 1, Math.min(i + 1 + bytes[i]!, bytes.length)), to);
      to += bytes[i]!;
    }
    return all;
  };
  const frames: Frame[] = [];
  let [clear, dispose, ms] = [-1, 0, 100];
  while (at < bytes.length) {
    const kind = bytes[at++];
    if (kind === 0x3b) break;
    if (kind === 0x21) {
      const label = bytes[at++];
      if (label === 0xf9) {
        const flags = bytes[at + 1]!;
        // As browsers do, a frame of 10 ms or less shows for 100.
        ms = word(at + 2) > 1 ? word(at + 2) * 10 : 100;
        dispose = (flags >> 2) & 7;
        clear = flags & 1 ? bytes[at + 4]! : -1;
      }
      blocks();
    } else if (kind === 0x2c) {
      const [left, top, w, h, flags] = [word(at), word(at + 2), word(at + 4), word(at + 6), bytes[at + 8]!];
      at += 9;
      const colours = flags & 0x80 ? table(flags) : shared;
      const bits = bytes[at++]!;
      frames.push({ left, top, width: w, height: h, interlaced: (flags & 0x40) !== 0, clear, dispose, ms, colours, bits, data: blocks() });
      [clear, dispose, ms] = [-1, 0, 100];
    } else break;
  }
  return frames.length > 0 ? { width, height, frames } : undefined;
}

/** The points of a frame, each a place in its colours (GIF's LZW). */
function pointsOf(frame: Frame): Uint8Array {
  const { data, bits, width, height } = frame;
  const out = new Uint8Array(width * height);
  const [clear, end] = [1 << bits, (1 << bits) + 1];
  const before = new Int16Array(4096);
  const last = new Uint8Array(4096);
  const stack = new Uint8Array(4097);
  for (let i = 0; i < clear; i++) last[i] = i;
  let [size, next, old, first, held, have, to] = [bits + 1, clear + 2, -1, 0, 0, 0, 0];
  for (let i = 0; i < data.length || have >= size; ) {
    while (have < size && i < data.length) {
      held |= data[i++]! << have;
      have += 8;
    }
    if (have < size) break;
    let code = held & ((1 << size) - 1);
    held >>>= size;
    have -= size;
    if (code === clear) {
      [size, next, old] = [bits + 1, clear + 2, -1];
      continue;
    }
    if (code === end || to >= out.length) break;
    const now = code;
    let high = 0;
    // A damaged file: no such code yet. Going on would make an entry that points at itself.
    if (code > next || (code === next && old < 0)) break;
    if (code === next) {
      stack[high++] = first;
      code = old;
    }
    while (code >= clear) {
      stack[high++] = last[code]!;
      code = before[code]!;
    }
    first = last[code]!;
    stack[high++] = first;
    while (high > 0 && to < out.length) out[to++] = stack[--high]!;
    if (old >= 0 && next < 4096) {
      before[next] = old;
      last[next++] = first;
      if (next === 1 << size && size < 12) size++;
    }
    old = now;
  }
  if (!frame.interlaced) return out;
  const rows = new Uint8Array(out.length);
  let from = 0;
  for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]] as const) for (let y = start; y < height; y += step) rows.set(out.subarray(from * width, ++from * width), y * width);
  return rows;
}

/** The points of a frame, kept while they are few: each size of a sheet reads them again. */
function drawnPoints(frame: Frame): Uint8Array {
  if (frame.points) return frame.points;
  const points = pointsOf(frame);
  if (frame.keep) frame.points = points;
  return points;
}

const CRC = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

/** `bytes` compressed as zlib does, with its fixed codes: a frame that repeats the one before it takes few bytes. */
async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  let out = new Uint8Array(Math.max(1024, bytes.length >> 2));
  let [to, held, have] = [0, 0, 0];
  const put = (value: number, count: number) => {
    held |= value << have;
    have += count;
    while (have >= 8) {
      if (to === out.length) {
        const more = new Uint8Array(out.length * 2);
        more.set(out);
        out = more;
      }
      out[to++] = held & 255;
      held >>>= 8;
      have -= 8;
    }
  };
  const turned = (value: number, count: number) => {
    let r = 0;
    for (let i = 0; i < count; i++) r |= ((value >> i) & 1) << (count - 1 - i);
    return r;
  };
  // The fixed code of each letter, its bits already turned, and its length.
  const code = new Uint16Array(288);
  const long = new Uint8Array(288);
  for (let i = 0; i < 288; i++) {
    const [value, count] = i < 144 ? [48 + i, 8] : i < 256 ? [400 + i - 144, 9] : i < 280 ? [i - 256, 7] : [192 + i - 280, 8];
    code[i] = turned(value, count);
    long[i] = count;
  }
  const steps = (count: number, group: number) => {
    const list: [from: number, extra: number][] = [];
    for (let i = 0, from = 0; i < count; i++) {
      const extra = Math.max(0, Math.floor(i / group) - 1);
      list.push([from, extra]);
      from += 1 << extra;
    }
    return list;
  };
  const lengths = steps(28, 4).map(([from, extra]) => [from + 3, extra] as const);
  const apart = steps(30, 2).map(([from, extra]) => [from + 1, extra] as const);
  const lengthAt = new Uint8Array(259);
  for (let n = 3; n < 259; n++) lengthAt[n] = n === 258 ? 28 : lengths.findLastIndex(([from]) => from <= n);
  put(0x78, 8);
  put(0x01, 8);
  put(1, 1);
  put(1, 2);
  const seen = new Int32Array(32768).fill(-1);
  const end = bytes.length;
  let [a, b] = [1, 0];
  for (let i = 0; i < end; ) {
    if ((i & 0xffff) < 258 && i > 0) await breathe();
    let [length, back] = [0, 0];
    if (i + 3 < end) {
      const hash = (Math.imul(bytes[i]! | (bytes[i + 1]! << 8) | (bytes[i + 2]! << 16), 0x9e3779b1) >>> 17) & 32767;
      const from = seen[hash]!;
      seen[hash] = i;
      if (from >= 0 && i - from <= 32768) {
        const most = Math.min(258, end - i);
        while (length < most && bytes[from + length] === bytes[i + length]) length++;
        back = i - from;
      }
    }
    if (length >= 4) {
      const l = lengthAt[length]!;
      put(code[257 + l]!, long[257 + l]!);
      if (l < 28) put(length - lengths[l]![0], lengths[l]![1]);
      let d = 0;
      while (d < 29 && apart[d + 1]![0] <= back) d++;
      put(turned(d, 5), 5);
      put(back - apart[d]![0], apart[d]![1]);
    } else {
      length = 1;
      put(code[bytes[i]!]!, long[bytes[i]!]!);
    }
    for (let n = 0; n < length; n++) {
      a += bytes[i++]!;
      if (a >= 65521) a -= 65521;
      b += a;
      if (b >= 65521) b -= 65521;
    }
  }
  put(code[256]!, long[256]!);
  if (have > 0) put(0, 8 - have);
  for (const byte of [b >> 8, b & 255, a >> 8, a & 255]) put(byte, 8);
  return out.slice(0, to);
}

/** A PNG of `rows` (a 0 before each row, then a byte a point), whose colours are `palette`, red, green, blue and alpha for each. */
async function png(width: number, height: number, rows: Uint8Array, palette: number[]): Promise<Uint8Array> {
  const chunk = (name: string, data: Uint8Array): Uint8Array => {
    const all = new Uint8Array(data.length + 12);
    const view = new DataView(all.buffer);
    view.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) all[4 + i] = name.charCodeAt(i);
    all.set(data, 8);
    let crc = 0xffffffff;
    for (let i = 4; i < data.length + 8; i++) crc = CRC[(crc ^ all[i]!) & 255]! ^ (crc >>> 8);
    view.setUint32(data.length + 8, (crc ^ 0xffffffff) >>> 0);
    return all;
  };
  const head = new Uint8Array(13);
  const view = new DataView(head.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  head.set([8, 3, 0, 0, 0], 8);
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("PLTE", new Uint8Array(palette.flatMap((c) => [c & 255, (c >> 8) & 255, (c >> 16) & 255]))),
    chunk("tRNS", new Uint8Array(palette.map((c) => (c >>> 24) & 255))),
    chunk("IDAT", await deflate(rows)),
    chunk("IEND", new Uint8Array(0)),
  ];
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

/** One size of the sheet: every `step`th frame, `by` times smaller. */
async function draw(gif: Gif, step: number, by: number): Promise<Sheet> {
  const { width: W, height: H, frames } = gif;
  const [width, height] = [Math.max(1, Math.floor(W / by)), Math.max(1, Math.floor(H / by))];
  const kept = Math.ceil(frames.length / step);
  const row = width + 1;
  const rows = new Uint8Array(row * height * kept);
  // The picture so far, each point the place of its colour in the sheet's 256: 0 is no colour.
  const whole = new Uint8Array(W * H);
  const places = new Map<number, number>();
  const palette = [0];
  // More colours than a sheet holds: near ones become one, and past 255 of those, the nearest that it has. Only the colours that a frame
  // draws count.
  let many = false;
  const level = (v: number) => (many ? (v >> 4) * 17 : v);
  const colourOf = (c: Uint8Array, i: number) => (level(c[i + 2]!) << 16) | (level(c[i + 1]!) << 8) | level(c[i]!);
  const used: Uint8Array[] = [];
  const all = new Set<number>();
  for (const frame of frames) {
    const points = drawnPoints(frame);
    const mine = new Uint8Array(256);
    for (let i = 0; i < points.length; i++) mine[points[i]!] = 1;
    used.push(mine);
    for (let i = 0; i * 3 + 2 < frame.colours.length; i++) if (mine[i] && i !== frame.clear) all.add(colourOf(frame.colours, i * 3));
    await breathe();
  }
  many = all.size > 255;
  const placeOf = (colour: number): number => {
    const had = places.get(colour);
    if (had !== undefined) return had;
    let place = palette.length;
    if (place < 256) palette.push((0xff000000 | colour) >>> 0);
    else {
      let least = Infinity;
      for (let i = 1; i < 256; i++) {
        const c = palette[i]!;
        const far = Math.abs((c & 255) - (colour & 255)) + Math.abs(((c >> 8) & 255) - ((colour >> 8) & 255)) + Math.abs(((c >> 16) & 255) - ((colour >> 16) & 255));
        if (far < least) [least, place] = [far, i];
      }
    }
    places.set(colour, place);
    return place;
  };
  const ms: number[] = [];
  for (let n = 0; n < frames.length; n++) {
    const frame = frames[n]!;
    const points = drawnPoints(frame);
    const before = frame.dispose === 3 ? whole.slice() : undefined;
    const colours = new Uint8Array(256);
    for (let i = 0; i * 3 + 2 < frame.colours.length; i++) if (used[n]![i] && i !== frame.clear) colours[i] = placeOf(colourOf(frame.colours, i * 3));
    const [right, bottom] = [Math.min(frame.width, W - frame.left), Math.min(frame.height, H - frame.top)];
    for (let y = 0; y < bottom; y++) {
      const [from, to] = [y * frame.width, (y + frame.top) * W + frame.left];
      for (let x = 0; x < right; x++) {
        const point = points[from + x]!;
        if (point !== frame.clear) whole[to + x] = colours[point]!;
      }
    }
    if (n % step === 0) {
      const at = (n / step) * height * row;
      for (let y = 0; y < height; y++) {
        const [from, to] = [y * by * W, at + y * row + 1];
        for (let x = 0; x < width; x++) rows[to + x] = whole[from + x * by]!;
      }
      ms.push(frame.ms);
    } else ms[ms.length - 1]! += frame.ms;
    if (before) whole.set(before);
    else if (frame.dispose === 2) for (let y = 0; y < bottom; y++) whole.fill(0, (y + frame.top) * W + frame.left, (y + frame.top) * W + frame.left + right);
    await breathe();
  }
  return { sheet: await png(width, height * kept, rows, palette), still: await png(width, height, rows.subarray(0, row * height), palette), width, height, ms };
}

/** The sheet of a GIF, each of its PNGs `most` bytes at most, or none when the bytes are no GIF or no size of it fits. With `only`, no more than its first frames. */
export async function sheetOf(bytes: Uint8Array, most: number, only?: number): Promise<Sheet | undefined> {
  const read = readGif(bytes);
  if (!read) return undefined;
  const gif = only === undefined ? read : { ...read, frames: read.frames.slice(0, only) };
  const count = gif.frames.length;
  let by = Math.max(1, Math.ceil(Math.max(gif.width, gif.height) / 420));
  let step = Math.ceil(count / MOST_FRAMES);
  const points = () => Math.ceil(count / step) * Math.floor(gif.width / by) * Math.floor(gif.height / by);
  const smaller = () => (count / step > 16 ? (step *= 2) : by++);
  // A sheet takes about the GIF's own bytes for the points that they share.
  const whole = count * gif.width * gif.height;
  if (whole <= MOST_KEPT) for (const frame of gif.frames) frame.keep = true;
  while (points() > MOST_POINTS || (only === undefined && (points() / whole) * bytes.length * 1.3 > most)) smaller();
  for (let turn = 0; turn < 5; turn++) {
    const made = await draw(gif, step, by);
    if (made.sheet.length <= most && made.still.length <= most) return made;
    // Bytes go down about as the points do.
    const want = (points() * most * 0.95) / made.sheet.length;
    do smaller();
    while (points() > want && by < 12);
  }
  return undefined;
}
