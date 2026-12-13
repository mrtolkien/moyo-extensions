// What Tolkhome reads from the home site (`/api/moyo` of Tolkhome Food, read only) and what it keeps: the latest lunch picks
// and the week, kept as one record, so that the view opens at once on what was fetched last, on every device of the account.
import { records } from "moyo/kit";

/** The home site: reachable on the home network alone. */
export const SITE = "http://docker:3001";
/** How the site is named where it is out of reach. */
export const SITE_NAME = "docker:3001";

/** A lunch pick, as the site gives it. */
export type Pick = {
  id?: number;
  name: string;
  cuisine: string;
  rating: string;
  /** Open at noon today. */
  open: boolean;
  /** A return, not a discovery. */
  again?: boolean;
  /** Its page on Tabelog. */
  url?: string;
  /** The latest visit's review. */
  note?: string;
};

/** A day of the week to come, as the site gives it. */
export type Day = {
  day: string;
  date?: string;
  lunch: string;
  dinner: string;
  today?: boolean;
};

/** What Tolkhome keeps: the latest answer of the site, and when it was fetched. */
export type Kept = {
  updated: number;
  picks: Pick[];
  week: Day[];
};

const kept = records<Kept>("state");

/** What was fetched last, on any device of the account. */
export const stored = (): Promise<Kept | undefined> => kept.get("latest").catch(() => undefined);

const asList = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

/** The site's picks and week, now: kept for the next time, and given. */
export async function fetchLatest(): Promise<Kept> {
  const answer = await fetch(`${SITE}/api/moyo`);
  if (!answer.ok) throw new Error(`the site answered ${answer.status}`);
  const body = (await answer.json()) as { updated?: number; picks?: unknown; week?: unknown };
  const latest: Kept = { updated: typeof body.updated === "number" ? body.updated : Date.now(), picks: asList<Pick>(body.picks), week: asList<Day>(body.week) };
  await kept.put("latest", latest);
  return latest;
}

/** The restaurants of the site's catalog that `query` names: the site searches, Japanese readings included. */
export async function search(query: string): Promise<Pick[]> {
  const answer = await fetch(`${SITE}/api/moyo?q=${encodeURIComponent(query)}`);
  if (!answer.ok) throw new Error(`the site answered ${answer.status}`);
  return asList<Pick>(((await answer.json()) as { found?: unknown }).found);
}

/** How long ago `at` was, in a person's words: "just now", "5 minutes ago", "2 hours ago", "3 days ago". */
export function agoOf(at: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}
