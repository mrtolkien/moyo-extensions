// What the extension keeps on the person's devices: who they are, their profile and newest matches in one record, and each match
// that they opened, so that the views draw at once and with no network.
import { records } from "moyo/kit";
import type { Match } from "./facts";
import type { Game, Me, Profile } from "./opgg";

export type Kept = { profile: Profile; games: Game[]; fetched: number };

const state = () => records("state");
const opened = () => records("games");

/** The most matches of the list: about 250 bytes each, in one record of 32 KB. */
export const MOST = 60;

export const keptMe = async (): Promise<Me | undefined> => {
  const me = (await state().get("me")) as Me | null | undefined;
  return me?.name ? me : undefined;
};
export const keepMe = async (me: Me): Promise<void> => void (await state().put("me", me));

/** Forgets the player and everything kept of them. */
export async function forgetMe(): Promise<void> {
  await Promise.all([state().remove("me"), state().remove("latest")]);
  for (const { key } of await opened().list({})) await opened().remove(key);
}

export const isMe = (a: Me, b: Me): boolean => a.name === b.name && a.tag === b.tag && a.region === b.region;

export async function keptGames(me: Me): Promise<Kept | undefined> {
  const kept = (await state().get("latest")) as Kept | null | undefined;
  return kept && isMe(kept.profile, me) ? kept : undefined;
}

/** The matches of `now` over those of `before`, each once, the newest first. */
export function joined(now: readonly Game[], before: readonly Game[]): Game[] {
  const all = new Map([...before, ...now].map((g) => [g.id, g]));
  return [...all.values()].sort((a, b) => b.at - a.at).slice(0, MOST);
}

export async function keepGames(kept: Kept): Promise<void> {
  await state().put("latest", kept as never);
  const listed = new Set(kept.games.map((g) => keyOf(g.id)));
  for (const { key } of await opened().list({})) if (!listed.has(key)) await opened().remove(key);
}

const keyOf = (id: string): string => id.replace(/[^A-Za-z0-9_-]/g, "");
export const keptMatch = async (id: string): Promise<Match | undefined> => ((await opened().get(keyOf(id))) as Match | null | undefined) ?? undefined;
export const keepMatch = async (id: string, match: Match): Promise<void> => void (await opened().put(keyOf(id), match as never));
