// What a Google Maps link says of its place, read from its address alone: the place's name, after `/maps/place/`, and its
// point, after `@`. Google Maps writes `https://www.google.com/maps/place/Calanque+de+Sormiou/@43.2096,5.4183,15z/…`.

/** The place that a card of Google Maps draws: its name, and its point when the address gives one. */
export interface Place {
  name: string;
  lat?: number;
  lng?: number;
}

/** The place of a Google Maps link, or none for an address that names no place. */
export function placeOf(url: string): Place | undefined {
  const m = /^https:\/\/(?:www\.)?google\.com\/maps\/place\/([^/?#]+)(?:\/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?))?/.exec(url);
  if (!m) return undefined;
  let name: string;
  try {
    name = decodeURIComponent(m[1]!.replace(/\+/g, " ")).trim();
  } catch {
    return undefined;
  }
  if (!name) return undefined;
  const lat = m[2] === undefined ? undefined : Number(m[2]);
  const lng = m[3] === undefined ? undefined : Number(m[3]);
  return { name, ...(lat !== undefined && lng !== undefined && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : {}) };
}

/** A point in a person's words: "43.2096, 5.4183". */
export const pointWords = (p: Place): string | undefined => (p.lat !== undefined && p.lng !== undefined ? `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}` : undefined);
