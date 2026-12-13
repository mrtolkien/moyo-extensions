// OGS's games: what it fetches from online-go.com, with no account, and what it keeps of them on the person's devices, the
// newest 100, each a record of the collection `games`. A game's moves are fetched when it is first opened.
import { records, type Value } from "moyo/kit";
import { lettersOf, movesOfGamedata, type Setup, type Stone } from "./go";

/** A game of the player's, as the list shows it and the game's pane opens it. */
export interface Game {
  id: number;
  opponent: string;
  /** The opponent's rank: "11k", "2d". */
  rank: string;
  /** The player's colour. */
  colour: Stone;
  size: number;
  /** "Won by 36.5 points", "Lost by resignation". */
  result: string;
  won: boolean;
  /** When it ended, in milliseconds since 1970. */
  ended: number;
  /** Its moves as letters (`lettersOf`), once fetched. */
  moves?: string;
  /** Who played the first move, once fetched: White after a handicap. Black when it is not said. */
  first?: Stone;
  /** The handicap's stones, once fetched. */
  setup?: Setup;
  /** The player whose game it is: a list fetched for another player lets it go. */
  player?: number;
}

/** What a game's moves are, once fetched. */
export type Moves = { moves: string; first: Stone; setup?: Setup };

const API = "https://online-go.com/api/v1";

/** The most games kept. */
export const MOST = 100;

/** A rank from OGS's ranking: 30 and up is dan, below is kyu. */
export const rankOf = (ranking: number): string => (ranking >= 30 ? `${Math.floor(ranking - 30) + 1}d` : `${Math.max(1, Math.floor(30 - ranking))}k`);

type Row = {
  id: number;
  width: number;
  black: number;
  outcome: string;
  black_lost: boolean;
  white_lost: boolean;
  ended: string | null;
  players: { black: { username: string; ranking?: number }; white: { username: string; ranking?: number } };
};

/** A row of OGS's list of a player's games, as a game: none for a game that has not ended. */
export function gameOf(row: Row, player: number): Game | undefined {
  if (!row.ended) return undefined;
  const colour: Stone = row.black === player ? "b" : "w";
  const them = colour === "b" ? row.players.white : row.players.black;
  const won = colour === "b" ? row.white_lost : row.black_lost;
  const how = /^[\d.]+ points$/.test(row.outcome) ? row.outcome : row.outcome.toLowerCase();
  return {
    id: row.id,
    opponent: them.username,
    rank: rankOf(them.ranking ?? 0),
    colour,
    size: row.width,
    result: `${won ? "Won" : "Lost"} by ${how}`,
    won,
    ended: Date.parse(row.ended),
    player,
  };
}

/** The player's newest games, from online-go.com. A refusal or no reach throws. */
export async function fetchGames(player: number): Promise<Game[]> {
  const response = await fetch(`${API}/players/${player}/games/?page_size=${MOST}&ordering=-ended`);
  if (!response.ok) throw new Error(`OGS answered ${response.status}`);
  const page = (await response.json()) as { results: Row[] };
  return page.results.flatMap((row) => gameOf(row, player) ?? []);
}

/** The moves of the game `id`, from online-go.com, as letters, with who played first and the handicap's stones. */
export async function fetchMoves(id: number): Promise<Moves> {
  const response = await fetch(`${API}/games/${id}`);
  if (!response.ok) throw new Error(`OGS answered ${response.status}`);
  const game = (await response.json()) as { gamedata: { moves: unknown[]; initial_player?: string; initial_state?: { black?: unknown; white?: unknown } } };
  const first: Stone = game.gamedata.initial_player === "white" ? "w" : "b";
  const state = game.gamedata.initial_state;
  const black = typeof state?.black === "string" ? state.black : "";
  const white = typeof state?.white === "string" ? state.white : "";
  return {
    moves: lettersOf(movesOfGamedata(game.gamedata.moves, first)),
    first,
    ...(black || white ? { setup: { ...(black ? { black } : {}), ...(white ? { white } : {}) } } : {}),
  };
}

/** The records of games: a game is JSON of a few fields, kept as it is. */
const games = () => {
  const r = records<Value>("games");
  return {
    list: async (range: { limit?: number }) => (await r.list(range)).map((one) => ({ key: one.key, value: one.value as unknown as Game })),
    get: async (key: string) => (await r.get(key)) as unknown as Game | undefined,
    put: (key: string, game: Game) => r.put(key, JSON.parse(JSON.stringify(game)) as Value),
    remove: (key: string) => r.remove(key),
  };
};

/** The games kept of `player`, newest first: a game kept before games named their player counts as theirs. */
export async function kept(player?: number): Promise<Game[]> {
  const all = await games().list({ limit: 1000 });
  return all
    .map((r) => r.value)
    .filter((g) => player === undefined || g.player === undefined || g.player === player)
    .sort((a, b) => b.ended - a.ended);
}

/** One game kept, or none. */
export const keptGame = (id: number): Promise<Game | undefined> => games().get(String(id));

/**
 * Keeps `fresh`, the newest games of `player` from OGS, with what is kept of each already (its moves, fetched by a game's
 * pane maybe since the list last read them), and lets go of another player's games and of the games past the newest 100.
 */
export async function keep(fresh: readonly Game[], player: number): Promise<Game[]> {
  const stored = await games().list({ limit: 1000 });
  const mine = stored.map((r) => r.value).filter((g) => g.player === undefined || g.player === player);
  for (const other of stored.filter((r) => r.value.player !== undefined && r.value.player !== player)) await games().remove(other.key);
  const known = new Map(mine.map((g) => [g.id, g]));
  const merged = fresh.map((g) => {
    const k = known.get(g.id);
    return k?.moves === undefined ? g : { ...g, moves: k.moves, ...(k.first ? { first: k.first } : {}), ...(k.setup ? { setup: k.setup } : {}) };
  });
  const all = [...new Map([...mine, ...merged].map((g) => [g.id, g])).values()].sort((a, b) => b.ended - a.ended);
  for (const g of merged) await games().put(String(g.id), g);
  for (const gone of all.slice(MOST)) await games().remove(String(gone.id));
  return all.slice(0, MOST);
}

/** Keeps the moves of `game`, once fetched. */
export const keepMoves = (game: Game, m: Moves): Promise<void> => games().put(String(game.id), { ...game, ...m });
