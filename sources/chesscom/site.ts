// Chess.com: what the extension fetches from the site, with no account, and how it reads it. A player's games come from
// its public API (api.chess.com), a month at a time, which is all that it offers. The game of a link comes from the
// address that the site's own page of a game reads (www.chess.com/callback): the public API has none for one game. The
// rest of the extension is the same as Lichess's, file for file; only this file, its tests
// (`site.test.ts`, `site.fixture.ts`), `theme.ts` and the manifest differ.
import { gameOf, pairsOf, readPair, rowsOf, START } from "./chess";
import { type Game, type Me, NEWEST } from "./kept";
import { clockOf, daysOf, HEADERS, type Link, type Linked } from "./linked";

export const SITE = { name: "Chess.com", host: "chess.com" } as const;

/** The address of a game's page. A game's id holds its kind: `live/190705388326`, `daily/1034198172`. */
export const addressOf = (id: string): string => `https://www.chess.com/game/${id}`;

type Player = { username: string; rating?: number; result: string };
export type Row = {
  url: string;
  tcn?: string;
  initial_setup?: string;
  time_control?: string;
  time_class?: string;
  end_time: number;
  rules: string;
  eco?: string;
  white: Player;
  black: Player;
};

/** The rules whose pieces move as in chess, with their names. The others (Crazyhouse, Bughouse) have moves that `chess.ts` does not know. */
const RULES: Record<string, string | undefined> = { chess: undefined, chess960: "Chess960", kingofthehill: "King of the Hill", threecheck: "3-Check" };

/** How a game ended, after "won", "lost" or "Draw": the word that the site gives the loser, or both players of a draw. */
const HOW: Record<string, string> = {
  checkmated: " by checkmate",
  resigned: " by resignation",
  timeout: " on time",
  abandoned: " by abandonment",
  kingofthehill: " by the king in the centre",
  threecheck: " by three checks",
  agreed: " by agreement",
  repetition: " by repetition",
  stalemate: " by stalemate",
  insufficient: " by too few pieces",
  timevsinsufficient: " on time",
  "50move": " by the 50-move rule",
};

/** The clock of `time`, as the site writes it: "180+2" in seconds, "1/86400" for a day a move. */
function clockText(time: string | undefined, kind: string | undefined): string {
  const slow = /^1\/(\d+)$/.exec(time ?? "");
  if (slow) return daysOf(Math.max(1, Math.round(Number(slow[1]) / 86_400)));
  const quick = /^(\d+)(?:\+(\d+(?:\.\d+)?))?$/.exec(time ?? "");
  if (!quick) return kind ?? "No clock";
  return clockOf(Number(quick[1]), Number(quick[2] ?? 0)) + (kind ? ` ${kind}` : "");
}

/** The opening that the address of its page names: `…/openings/Reti-Opening-1...d5-2.e3-g6` is "Reti Opening". */
export function openingOf(address: string | undefined): string | undefined {
  const page = address?.split("/openings/")[1];
  if (!page) return undefined;
  let words = page;
  try {
    words = decodeURIComponent(page);
  } catch {
    // An address with a sign that reads as no letter: its words as they are.
  }
  const name = words.replace(/(?:-with)?(?:-|\.{3})\d+[-.].*$/, "").replace(/-/g, " ").trim();
  return name && name !== "Undefined" ? name : undefined;
}

/** What both a list's game and a link's game have. */
function played(row: { moves: string; setup?: string; rules: string; clock: string; opening?: string }) {
  const setup = row.setup && row.setup !== START ? row.setup : undefined;
  const game = gameOf(setup ?? START, pairsOf(row.moves), readPair);
  const rules = RULES[row.rules];
  return { end: game.end, of: { clock: row.clock, moves: game.letters, ...(rules ? { rules } : {}), ...(row.opening ? { opening: row.opening } : {}), ...(setup ? { setup } : {}) } };
}

/** A game of Chess.com's month, as a game: none for one that was called off, or whose rules are not read. */
export function readGame(row: Row, player: string): Game | undefined {
  const id = /\/game\/((?:live|daily)\/\d+)/.exec(row.url)?.[1];
  if (!id || !(row.rules in RULES) || !row.tcn || row.white.result === "aborted") return undefined;
  const side = row.white.username.toLowerCase() === player ? "w" : "b";
  const [us, them] = side === "w" ? [row.white, row.black] : [row.black, row.white];
  const outcome = us.result === "win" ? "won" : them.result === "win" ? "lost" : "drawn";
  const how = HOW[outcome === "won" ? them.result : us.result] ?? "";
  const opening = openingOf(row.eco);
  const { end, of } = played({ moves: row.tcn, setup: row.initial_setup, rules: row.rules, clock: clockText(row.time_control, row.time_class), ...(opening ? { opening } : {}) });
  return {
    id,
    opponent: them.username,
    ...(them.rating ? { rating: them.rating } : {}),
    side,
    outcome,
    result: (outcome === "won" ? "Won" : outcome === "lost" ? "Lost" : "Draw") + how,
    ended: row.end_time * 1000,
    final: rowsOf(end),
    ...(end.last ? { last: end.last } : {}),
    player,
    ...of,
  };
}

/** The most months that a fetch reads back for a player who plays little. */
const MONTHS = 6;

async function read<T>(address: string): Promise<T | undefined> {
  const response = await fetch(address, { headers: HEADERS });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`Chess.com answered ${response.status}`);
  return (await response.json()) as T;
}

/** The player's newest games, from the newest months that they played in. A refusal or no reach throws. */
export async function fetchGames(player: string): Promise<Game[]> {
  const played = await read<{ archives: string[] }>(`https://api.chess.com/pub/player/${encodeURIComponent(player)}/games/archives`);
  const games: Game[] = [];
  for (const month of (played?.archives ?? []).slice(-MONTHS).reverse()) {
    const rows = (await read<{ games: Row[] }>(month))?.games ?? [];
    // The site gives a month's oldest game first. A busy month holds hundreds: only the newest are read.
    for (let i = rows.length - 1; i >= 0 && games.length < NEWEST; i--) {
      const game = readGame(rows[i]!, player);
      if (game) games.push(game);
    }
    if (games.length >= NEWEST) break;
  }
  return games;
}

/** The player that `typed` names on Chess.com, or none. A refusal or no reach throws. */
export async function findPlayer(typed: string): Promise<Me | undefined> {
  const name = typed.trim().replace(/^@/, "").toLowerCase();
  if (!/^[\w-]{2,30}$/.test(name)) return undefined;
  const user = await read<{ username?: string; url?: string }>(`https://api.chess.com/pub/player/${name}`);
  // The profile's address holds the name as its owner writes it.
  return user?.username ? { id: user.username, name: user.url?.split("/member/")[1] ?? user.username } : undefined;
}

/** The game that an address of Chess.com names (`/game/live/190705388326`, `/analysis/game/daily/…`, `?move=30`), or none. */
export function readLink(url: string): Link | undefined {
  const address = /^https:\/\/(?:www\.)?chess\.com\/(?:analysis\/)?(?:game\/(?:(live|daily)\/)?|(live|daily)\/game\/)(\d+)(?:\/\w+)?\/?(?:\?([^#]*))?(?:#.*)?$/.exec(url);
  if (!address) return undefined;
  const kind = address[1] ?? address[2];
  const move = /(?:^|&)move=(\d+)(?:&|$)/.exec(address[4] ?? "")?.[1];
  return { id: kind ? `${kind}/${address[3]}` : address[3]!, flipped: /(?:^|&)flip=true(?:&|$)/.test(address[4] ?? ""), ...(move ? { move: Number(move) } : {}) };
}

type Page = {
  game?: {
    type?: string;
    moveList?: string;
    initialSetup?: string;
    isFinished?: boolean;
    colorOfWinner?: string;
    gameEndReason?: string;
    /** The site's own words for the end: "Double forfeit". */
    resultMessage?: string;
    daysPerTurn?: number;
    pgnHeaders?: { White?: string; Black?: string; FEN?: string; TimeControl?: string };
  };
};

/** The game `id` of Chess.com, whoever played it: none when there is none, or its rules are not read. A refusal or no reach throws. */
export async function fetchLinked(id: string): Promise<Linked | undefined> {
  // An address with no kind names a live game or a daily one.
  for (const named of id.includes("/") ? [id] : [`live/${id}`, `daily/${id}`]) {
    const [kind, number] = named.split("/");
    const game = (await read<Page>(`https://www.chess.com/callback/${kind}/game/${number}`))?.game;
    if (!game) continue;
    const rules = game.type ?? "chess";
    if (!(rules in RULES)) return undefined;
    const head = game.pgnHeaders ?? {};
    const how = HOW[game.gameEndReason ?? ""] ?? "";
    const winner = game.colorOfWinner === "white" ? "White" : game.colorOfWinner === "black" ? "Black" : undefined;
    const clock = game.daysPerTurn ? daysOf(game.daysPerTurn) : clockText(head.TimeControl, undefined);
    return {
      id: named,
      white: head.White ?? "White",
      black: head.Black ?? "Black",
      result: !game.isFinished ? "" : winner ? `${winner} won${how}` : how ? `Draw${how}` : (game.resultMessage ?? "Draw"),
      ...played({ moves: game.moveList ?? "", setup: game.initialSetup || head.FEN, rules, clock }).of,
    };
  }
  return undefined;
}
