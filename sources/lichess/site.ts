// Lichess: what the extension fetches from lichess.org, with no account, and how it reads it. The rest of the extension
// is the same as Chess.com's, file for file; only this file, its tests
// (`site.test.ts`, `site.fixture.ts`), `theme.ts` and the manifest differ.
import { gameOf, readSan, rowsOf, START } from "./chess";
import { type Game, type Me, NEWEST } from "./kept";
import { clockOf, daysOf, HEADERS, type Link, type Linked } from "./linked";

export const SITE = { name: "Lichess", host: "lichess.org" } as const;

/** The address of a game's page. */
export const addressOf = (id: string): string => `https://lichess.org/${id}`;

type Player = { user?: { id: string; name: string }; rating?: number; aiLevel?: number; name?: string };
export type Row = {
  id: string;
  variant: string;
  speed: string;
  status: string;
  lastMoveAt: number;
  players: { white: Player; black: Player };
  winner?: "white" | "black";
  initialFen?: string;
  opening?: { name: string };
  moves?: string;
  clock?: { initial: number; increment: number };
  daysPerTurn?: number;
};

/** The variants whose pieces move as in chess, with their names. The others (Crazyhouse, Atomic, …) have moves that `chess.ts` does not know. */
const RULES: Record<string, string | undefined> = { standard: undefined, chess960: "Chess960", fromPosition: "From a position", kingOfTheHill: "King of the Hill", threeCheck: "Three-check" };
/** The kinds of games that a fetch asks for: the speeds of chess, and the variants of `RULES`. */
const KINDS = "ultraBullet,bullet,blitz,rapid,classical,correspondence,chess960,kingOfTheHill,threeCheck";
const SPEEDS: Record<string, string> = { ultraBullet: "ultrabullet", bullet: "bullet", blitz: "blitz", rapid: "rapid", classical: "classical", correspondence: "correspondence" };

/** How a game ended, after "won" or "Draw". */
function howOf(row: Row): string {
  if (row.status === "variantEnd") return row.variant === "threeCheck" ? " by three checks" : " by the king in the centre";
  const how: Record<string, string> = { mate: " by checkmate", resign: " by resignation", stalemate: " by stalemate", outoftime: " on time", timeout: " by abandonment", cheat: " by a fair play ruling" };
  return how[row.status] ?? "";
}

const nameOf = (p: Player): string => p.user?.name ?? p.name ?? (p.aiLevel ? `Stockfish level ${p.aiLevel}` : "Anonymous");
const clockText = (row: Row): string => (row.clock ? `${clockOf(row.clock.initial, row.clock.increment)} ${SPEEDS[row.speed] ?? row.speed}` : row.daysPerTurn ? daysOf(row.daysPerTurn) : "No clock");

/** What both a list's game and a link's game have. */
function played(row: Row) {
  const setup = row.initialFen && row.initialFen !== START ? row.initialFen : undefined;
  const game = gameOf(setup ?? START, (row.moves ?? "").split(" ").filter(Boolean), readSan);
  const rules = RULES[row.variant];
  return {
    end: game.end,
    of: { clock: clockText(row), moves: game.letters, ...(rules ? { rules } : {}), ...(row.opening ? { opening: row.opening.name } : {}), ...(setup ? { setup } : {}) },
  };
}

/** A row of Lichess's list of a player's games, as a game: none for one that was called off, or whose rules are not read. */
export function readGame(row: Row, player: string): Game | undefined {
  if (!(row.variant in RULES) || !row.moves || ["created", "started", "aborted", "noStart"].includes(row.status)) return undefined;
  const side = row.players.white.user?.id === player ? "w" : "b";
  const them = side === "w" ? row.players.black : row.players.white;
  const outcome = !row.winner ? "drawn" : (row.winner === "white") === (side === "w") ? "won" : "lost";
  const { end, of } = played(row);
  return {
    id: row.id,
    opponent: nameOf(them),
    ...(them.rating ? { rating: them.rating } : {}),
    side,
    outcome,
    result: (outcome === "won" ? "Won" : outcome === "lost" ? "Lost" : "Draw") + howOf(row),
    ended: row.lastMoveAt,
    final: rowsOf(end),
    ...(end.last ? { last: end.last } : {}),
    player,
    ...of,
  };
}

/** The player's newest games, from Lichess, one a line of its answer. A refusal or no reach throws. */
export async function fetchGames(player: string): Promise<Game[]> {
  const asked = `https://lichess.org/api/games/user/${encodeURIComponent(player)}?max=${NEWEST}&opening=true&perfType=${KINDS}`;
  const response = await fetch(asked, { headers: { ...HEADERS, Accept: "application/x-ndjson" } });
  if (!response.ok) throw new Error(`Lichess answered ${response.status}`);
  const rows = (await response.text()).split("\n").filter((line) => line.trim() !== "");
  // With several kinds asked, Lichess gives more games than `max`.
  return rows.slice(0, NEWEST).flatMap((line) => readGame(JSON.parse(line) as Row, player) ?? []);
}

/** The player that `typed` names on Lichess, or none. A refusal or no reach throws. */
export async function findPlayer(typed: string): Promise<Me | undefined> {
  const name = typed.trim().replace(/^@/, "");
  if (!/^[\w-]{2,30}$/.test(name)) return undefined;
  const response = await fetch(`https://lichess.org/api/user/${name}`, { headers: HEADERS });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`Lichess answered ${response.status}`);
  const user = (await response.json()) as { id?: string; username?: string };
  return user.id ? { id: user.id, name: user.username ?? user.id } : undefined;
}

/** Pages of Lichess whose names are as long as a game's. */
const PAGES = new Set(["training", "analysis", "practice", "streamer", "features"]);

/** The game that an address of Lichess names (`/q7ZvsdUF`, `/q7ZvsdUF/black#30`, or a player's own 12 letters), or none. */
export function readLink(url: string): Link | undefined {
  const read = /^https:\/\/lichess\.org\/([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(?:\/(white|black))?\/?(?:\?[^#]*)?(?:#(\d+))?$/.exec(url);
  if (!read || PAGES.has(read[1]!)) return undefined;
  return { id: read[1]!, flipped: read[2] === "black", ...(read[3] ? { move: Number(read[3]) } : {}) };
}

/** The game `id` of Lichess, whoever played it: none when its rules are not read. A refusal or no reach throws. */
export async function fetchLinked(id: string): Promise<Linked | undefined> {
  const response = await fetch(`https://lichess.org/game/export/${id}?opening=true&clocks=false&evals=false`, { headers: { ...HEADERS, Accept: "application/json" } });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`Lichess answered ${response.status}`);
  const row = (await response.json()) as Row;
  if (!(row.variant in RULES)) return undefined;
  const over = !["created", "started", "aborted", "noStart"].includes(row.status);
  const result = !over ? "" : row.winner ? `${row.winner === "white" ? "White" : "Black"} won${howOf(row)}` : `Draw${howOf(row)}`;
  return { id: row.id, white: nameOf(row.players.white), black: nameOf(row.players.black), result, ...played(row).of };
}
