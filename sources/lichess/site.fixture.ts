// What lichess.org answers, in its own shape, for the tests of the list and of the links.
import { HOUR, OPERA } from "./host.fixture";
import type { Row } from "./site";

/** Morphy's game at the Opera as Lichess gives it; `more` changes it. */
export const row = (more: Partial<Row> = {}): Row => ({
  id: "opera000",
  variant: "standard",
  speed: "rapid",
  status: "mate",
  lastMoveAt: Date.now() - HOUR,
  players: { white: { user: { id: "morphy", name: "Morphy" }, rating: 2690 }, black: { user: { id: "duke", name: "Duke" }, rating: 1500 } },
  winner: "white",
  opening: { name: "Philidor Defense" },
  moves: OPERA.join(" "),
  clock: { initial: 600, increment: 0 },
  ...more,
});

const drawn = row({ id: "drawn000", status: "draw", lastMoveAt: Date.now() - 2 * HOUR, moves: "e4 e5" });
delete drawn.winner;
/** Not listed: a game called off, one whose rules are not read, and one that goes on. */
const others = [row({ id: "aborted0", status: "aborted", moves: "e4" }), row({ id: "houses00", variant: "crazyhouse" }), row({ id: "started0", status: "started" })];

const GAMES = "GET https://lichess.org/api/games/user/morphy*";
/** The site with one player, Morphy, who has two games to list: one won, then one drawn. */
export const network = {
  "GET https://lichess.org/api/user/Morphy": { status: 200, body: { id: "morphy", username: "Morphy" } },
  "GET https://lichess.org/api/user/Nobody": { status: 404, body: {} },
  [GAMES]: { status: 200, body: [row(), ...others, drawn].map((r) => JSON.stringify(r)).join("\n") + "\n" },
  "GET https://lichess.org/game/export/opera000*": { status: 200, body: row() },
  "GET https://lichess.org/game/export/houses00*": { status: 200, body: row({ variant: "crazyhouse" }) },
  "GET https://lichess.org/game/export/gone0000*": { status: 404, body: {} },
};
/** The same with no game to give. */
export const nothing = { ...network, [GAMES]: { status: 200, body: "" } };

/** Morphy's game: its id, its address, one that opens it from Black's side at the 23rd move, and addresses that make no card. */
export const OPENED = { id: "opera000", address: "https://lichess.org/opera000", link: "https://lichess.org/opera000/black#23", none: ["https://lichess.org/houses00", "https://lichess.org/gone0000"] };
