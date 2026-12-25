// What Chess.com answers, in its own shape, for the tests of the list and of the links.
import { HOUR } from "./host.fixture";
import type { Row } from "./site";

/** The moves of Morphy's game at the Opera as Chess.com writes them: its castle is the king's landing, c1. */
export const OPERA = "mC0KgvZRlB6EBKEvdvRKfA!Tvr70bsYQcMXHsHQHAH5Zec47dZ7Zhd0SHZTZr5Z5d7";

/** Morphy's game as a month of Chess.com holds it; `more` changes it. */
export const row = (more: Partial<Row> = {}): Row => ({
  url: "https://www.chess.com/game/live/1858",
  tcn: OPERA,
  initial_setup: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  time_control: "600",
  time_class: "rapid",
  end_time: Math.floor((Date.now() - HOUR) / 1000),
  rules: "chess",
  eco: "https://www.chess.com/openings/Philidor-Defense-3.d4-Bg4",
  white: { username: "Morphy", rating: 2690, result: "win" },
  black: { username: "Duke", rating: 1500, result: "checkmated" },
  ...more,
});

const drawn = row({ url: "https://www.chess.com/game/daily/1859", tcn: "mC0K", time_control: "1/259200", time_class: "daily", end_time: Math.floor(Date.now() / 1000) - 7200, white: { username: "Morphy", result: "agreed" }, black: { username: "Duke", result: "agreed" } });
/** Not listed: a game whose rules are not read, and one with no moves. */
const others = [row({ url: "https://www.chess.com/game/live/7", rules: "crazyhouse" }), row({ url: "https://www.chess.com/game/live/8", tcn: "" })];

const MONTHS = "GET https://api.chess.com/pub/player/morphy/games/archives";
const page = (type = "chess") => ({
  game: { type, moveList: OPERA, isFinished: true, colorOfWinner: "white", gameEndReason: "checkmated", pgnHeaders: { White: "Morphy", Black: "Duke", TimeControl: "600" } },
});
/** The site with one player, Morphy, who has two games to list, in two months: one won, then one drawn. */
export const network = {
  "GET https://api.chess.com/pub/player/morphy": { status: 200, body: { username: "morphy", url: "https://www.chess.com/member/Morphy" } },
  "GET https://api.chess.com/pub/player/nobody": { status: 404, body: {} },
  [MONTHS]: { status: 200, body: { archives: ["https://api.chess.com/pub/player/morphy/games/2026/11", "https://api.chess.com/pub/player/morphy/games/2026/12"] } },
  "GET https://api.chess.com/pub/player/morphy/games/2026/11": { status: 200, body: { games: [others[0], drawn] } },
  "GET https://api.chess.com/pub/player/morphy/games/2026/12": { status: 200, body: { games: [others[1], row()] } },
  "GET https://www.chess.com/callback/live/game/1858": { status: 200, body: page() },
  "GET https://www.chess.com/callback/live/game/7": { status: 200, body: page("crazyhouse") },
  "GET https://www.chess.com/callback/live/game/9": { status: 200, body: { game: { isFinished: true, gameEndReason: "doubleforfeit", resultMessage: "Double forfeit", moveList: "mC", pgnHeaders: { White: "Morphy", Black: "Duke", TimeControl: "600" } } } },
  "GET https://www.chess.com/callback/live/game/404": { status: 404, body: {} },
};
/** The same with no game to give. */
export const nothing = { ...network, [MONTHS]: { status: 200, body: { archives: [] } } };

/** Morphy's game: its id, its address, one that opens it from Black's side at the 23rd move, and addresses that make no card. */
export const OPENED = { id: "live/1858", address: "https://www.chess.com/game/live/1858", link: "https://www.chess.com/game/live/1858?move=23&flip=true", none: ["https://www.chess.com/game/live/7", "https://www.chess.com/game/live/404"] };
