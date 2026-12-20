// What a Google Maps link says of its place. A long link says it in its address: the place's name, after `/maps/place/`, and its
// point, after `@`: `https://www.google.com/maps/place/Calanque+de+Sormiou/@43.2096,5.4183,15z/…`. A short link
// (`https://maps.app.goo.gl/…`) says nothing itself: its first redirect does, in the `Location` header, as either a long link or
// `https://maps.google.com/maps?q=Ramen+Maji,+2F+2+Chome-6-2,+Musashino,+Tokyo`.

/** The place that a card of Google Maps draws: its name, its point when the address gives one, and its address when it has one. */
export interface Place {
  name: string;
  lat?: number;
  lng?: number;
  address?: string;
}

const POINT = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;

/** A text of an address, `+` for a space and `%` escapes undone, or none when it is not valid. */
function unescaped(text: string): string | undefined {
  try {
    return decodeURIComponent(text.replace(/\+/g, " ")).trim();
  } catch {
    return undefined;
  }
}

/** A point, or none when a number is not one or lies off the globe. */
function pointOf(lat: number, lng: number): { lat: number; lng: number } | undefined {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : undefined;
}

/** The place of a Google Maps link of a place, or none for an address that names no place. */
export function placeOf(url: string): Place | undefined {
  const m = /^https:\/\/(?:www\.)?google\.com\/maps\/place\/([^/?#]+)(?:\/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?))?/.exec(url);
  if (!m) return undefined;
  const name = unescaped(m[1]!);
  if (!name) return undefined;
  const point = m[2] === undefined ? undefined : pointOf(Number(m[2]), Number(m[3]));
  return { name, ...point };
}

/** Whether `url` is a short link of Google Maps, the one kind that needs its first redirect read. */
export const isShortLink = (url: string): boolean => /^https:\/\/maps\.app\.goo\.gl\/[\w-]+/.test(url);

/**
 * The place that the first redirect of a short link leads to: a long link of a place, or the search of a place by its name
 * (`q` or `query`), whose first part is the name and whose rest is the address, or by its point. None for any other address,
 * and for another site's: only Google's own pages are read.
 */
export function placeOfRedirect(location: string): Place | undefined {
  const long = placeOf(location);
  if (long) return long;
  const m = /^https:\/\/(?:maps|www)\.google\.com(?:\/maps(?:\/search)?)?\/?\?([^#]*)/.exec(location);
  if (!m) return undefined;
  const query = /(?:^|&)(?:q|query)=([^&]*)/.exec(m[1]!);
  const text = query && unescaped(query[1]!);
  if (!text) return undefined;
  const at = POINT.exec(text);
  if (at) {
    const point = pointOf(Number(at[1]), Number(at[2]));
    return point ? { name: "Dropped pin", ...point } : undefined;
  }
  const comma = text.indexOf(",");
  const name = (comma < 0 ? text : text.slice(0, comma)).trim();
  const address = comma < 0 ? "" : text.slice(comma + 1).trim();
  return name ? { name, ...(address ? { address } : {}) } : undefined;
}

/** A point in a person's words: "43.2096, 5.4183". */
export const pointWords = (p: Place): string | undefined => (p.lat !== undefined && p.lng !== undefined ? `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}` : undefined);

/** What a card says under a place's name: its point when it has one, else its address. */
export const detailWords = (p: Place): string | undefined => pointWords(p) ?? p.address;
