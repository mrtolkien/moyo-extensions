// What the extension keeps on the person's devices: who they are on the site (the collection `me`), and their newest 100
// games, each a record of the collection `games` with its moves. A fetch asks for the newest few only; the older ones stay
// as they were kept.
import { records, type Value } from "moyo/kit";
import type { Side } from "./chess";

export type Outcome = "won" | "drawn" | "lost";

/** A game of the player's, as the list shows it and the game's pane opens it. */
export type Game = {
  /** The game's name in its address on the site. */
  id: string;
  opponent: string;
  /** The opponent's rating, when the site gives one. */
  rating?: number;
  /** The player's side. */
  side: Side;
  outcome: Outcome;
  /** "Won by checkmate", "Lost on time", "Draw by repetition". */
  result: string;
  /** Its clock and its kind: "3+2 blitz", "3 days/move". */
  clock: string;
  /** The rules, when they are not the usual ones: "Chess960". */
  rules?: string;
  opening?: string;
  /** When it ended, in milliseconds since 1970. */
  ended: number;
  /** Its moves, two letters each (`chess.ts`), and the position before the first, when it is not the usual one. */
  moves: string;
  setup?: string;
  /** Its last position (`rowsOf`): what the list draws with no move replayed. */
  final: string;
  /** The two squares of its last move. */
  last?: { from: number; to: number };
  /** The player whose game it is: a list fetched for another player lets it go. */
  player: string;
};

/** Who the person is on the site: the name that its addresses use, and the name as the site writes it. */
export interface Me {
  id: string;
  name: string;
}

/** The most games kept, and how many of the newest a fetch asks for. */
export const MOST = 100;
export const NEWEST = 30;

const me = () => records<Value>("me");

/** Who the person said they are, or none yet. */
export async function keptMe(): Promise<Me | undefined> {
  const said = (await me().get("player")) as unknown as Me | null | undefined;
  return said?.id ? said : undefined;
}

/** Keeps who the person is, on every device of theirs. None lets it go: the pane then asks again. */
export const keepMe = (who: Me | undefined): Promise<void> => (who ? me().put("player", { id: who.id, name: who.name }) : me().remove("player"));

const games = () => records<Game>("games");

const newestFirst = (a: Game, b: Game) => b.ended - a.ended;

/** The games kept of `player`, newest first. */
export async function kept(player: string): Promise<Game[]> {
  const all = await games().list({ limit: 1000 });
  return all.map((r) => r.value).filter((g) => g.player === player).sort(newestFirst);
}

/** One game kept, or none. */
export const keptGame = (id: string): Promise<Game | undefined> => games().get(id);

/** Keeps `fresh`, the newest games of `player` from the site, and lets go of another player's games and of the games past the newest 100. */
export async function keep(fresh: readonly Game[], player: string): Promise<Game[]> {
  const stored = await games().list({ limit: 1000 });
  for (const one of stored) if (one.value.player !== player) await games().remove(one.key);
  const known = new Map(stored.filter((r) => r.value.player === player).map((r) => [r.key, r.value]));
  const all = [...new Map([...known, ...fresh.map((g) => [g.id, g] as const)]).values()].sort(newestFirst);
  const rest = all.slice(0, MOST);
  // A game that ended never changes: only the new ones are written.
  for (const g of rest) if (!known.has(g.id)) await games().put(g.id, g);
  for (const g of all.slice(MOST)) if (known.has(g.id)) await games().remove(g.id);
  return rest;
}
