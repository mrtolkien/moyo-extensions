// OGS's games: what it fetches from online-go.com, with no account, and what it keeps of them on the person's devices, the
// newest 100, each a record of the collection `games`. A fetch asks for the newest 10 only, which online-go.com answers
// fast; the older ones stay as they were kept. A game's moves are fetched behind the list, or when it is first opened.
// Who the person is on online-go.com is kept in the collection `me`, once they typed their name or their number in the pane.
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

/** The most games kept, and how many of the newest a fetch asks for. */
export const MOST = 100;
export const NEWEST = 10;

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
  const response = await fetch(`${API}/players/${player}/games/?page_size=${NEWEST}&ordering=-ended`);
  if (!response.ok) throw new Error(`OGS answered ${response.status}`);
  const page = (await response.json()) as { results: Row[] };
  return page.results.flatMap((row) => gameOf(row, player) ?? []);
}

/** Who the person is on online-go.com: their number, and their name as the site writes it. */
export interface Me {
  id: number;
  name: string;
}

/**
 * The player that `typed` names on online-go.com: a number is the player's own, and a name is looked up as the site spells
 * it. None for a name that the site does not know. A refusal or no reach throws.
 */
export async function findPlayer(typed: string): Promise<Me | undefined> {
  const text = typed.trim();
  if (text === "") return undefined;
  const asked = /^\d+$/.test(text) ? `${API}/players/${text}` : `${API}/players/?username=${encodeURIComponent(text)}`;
  const response = await fetch(asked);
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`OGS answered ${response.status}`);
  const answer = (await response.json()) as { id?: number; username?: string; results?: { id: number; username: string }[] };
  const found = answer.results ? answer.results[0] : answer;
  return found && typeof found.id === "number" ? { id: found.id, name: String(found.username ?? found.id) } : undefined;
}

const me = () => records<Value>("me");

/** Who the person said they are, or none yet. */
export const keptMe = async (): Promise<Me | undefined> => ((await me().get("player")) as unknown as Me | null) ?? undefined;

/**
 * Keeps who the person is, on every device of theirs. None keeps that they asked to change player (a player with the
 * number 0): the pane then asks again, also where Moyo's settings still hold a player number from before.
 */
export const keepMe = (who: Me | undefined): Promise<void> => me().put("player", { id: who?.id ?? 0, name: who?.name ?? "" });

/** A game of online-go.com as its own page names it, for the card of its link: its players, its result, and its moves. */
export interface Linked {
  id: number;
  size: number;
  black: string;
  white: string;
  /** "Black won by 36.5 points", or "" for a game that goes on. */
  result: string;
  moves: Moves;
}

/** The game `id` of online-go.com, whoever played it. A refusal or no reach throws. */
export async function fetchGame(id: number): Promise<Linked> {
  const response = await fetch(`${API}/games/${id}`);
  if (!response.ok) throw new Error(`OGS answered ${response.status}`);
  const game = (await response.json()) as Row & { gamedata: Gamedata };
  const how = /^[\d.]+ points$/.test(game.outcome ?? "") ? game.outcome : (game.outcome ?? "").toLowerCase();
  return {
    id,
    size: game.width,
    black: game.players?.black?.username ?? "Black",
    white: game.players?.white?.username ?? "White",
    result: game.ended && how ? `${game.black_lost ? "White" : "Black"} won by ${how}` : "",
    moves: movesOfData(game.gamedata),
  };
}

type Gamedata = { moves: unknown[]; initial_player?: string; initial_state?: { black?: unknown; white?: unknown } };

/** A game's moves as letters, with who played first and the handicap's stones, from OGS's `gamedata`. */
function movesOfData(data: Gamedata): Moves {
  const first: Stone = data.initial_player === "white" ? "w" : "b";
  const state = data.initial_state;
  const black = typeof state?.black === "string" ? state.black : "";
  const white = typeof state?.white === "string" ? state.white : "";
  return {
    moves: lettersOf(movesOfGamedata(data.moves, first)),
    first,
    ...(black || white ? { setup: { ...(black ? { black } : {}), ...(white ? { white } : {}) } } : {}),
  };
}

/** The moves of the game `id`, from online-go.com, as letters, with who played first and the handicap's stones. */
export async function fetchMoves(id: number): Promise<Moves> {
  const response = await fetch(`${API}/games/${id}`);
  if (!response.ok) throw new Error(`OGS answered ${response.status}`);
  return movesOfData(((await response.json()) as { gamedata: Gamedata }).gamedata);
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
