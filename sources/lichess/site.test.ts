// What `site.ts` reads of Lichess: a game with each way of ending, its clock, and the addresses that name a game. Run here
// after `just extension-kit` on this folder: `nsh test site.test.ts`.
import { expect, test } from "nsh/test";
import { namesOf } from "./chess";
import { readGame, readLink } from "./site";
import { row } from "./site.fixture";

test("a_game_says_how_it_ended_for_the_player", () => {
  const ends = (status: string, winner?: "white" | "black", variant = "standard") => {
    const one = row({ status, variant });
    if (winner) one.winner = winner;
    else delete one.winner;
    return readGame(one, "morphy")?.result;
  };
  expect(ends("mate", "white")).toBe("Won by checkmate");
  expect(ends("resign", "black")).toBe("Lost by resignation");
  expect(ends("outoftime", "white")).toBe("Won on time");
  expect(ends("outoftime")).toBe("Draw on time");
  expect(ends("stalemate")).toBe("Draw by stalemate");
  expect(ends("draw")).toBe("Draw");
  expect(ends("variantEnd", "black", "threeCheck")).toBe("Lost by three checks");
  expect(ends("aborted")).toBe(undefined);
  expect(ends("mate", "white", "atomic")).toBe(undefined);
});

test("the_other_side_is_named_whoever_it_is", () => {
  const against = (black: object) => readGame(row({ players: { white: { user: { id: "morphy", name: "Morphy" } }, black } }), "morphy")!;
  expect(against({ aiLevel: 3 }).opponent).toBe("Stockfish level 3");
  expect(against({}).opponent).toBe("Anonymous");
  const theirs = readGame(row(), "duke")!;
  expect([theirs.side, theirs.opponent, theirs.rating, theirs.outcome]).toEqual(["b", "Morphy", 2690, "lost"]);
});

test("a_clock_reads_as_players_say_it", () => {
  const clock = (more: object) => {
    const one = row(more);
    return readGame(one, "morphy")!.clock;
  };
  expect(clock({ speed: "blitz", clock: { initial: 180, increment: 2 } })).toBe("3+2 blitz");
  expect(clock({ speed: "ultraBullet", clock: { initial: 15, increment: 0 } })).toBe("¼+0 ultrabullet");
  expect(clock({ speed: "correspondence", clock: undefined, daysPerTurn: 3 })).toBe("3 days/move");
  expect(clock({ speed: "correspondence", clock: undefined })).toBe("No clock");
});

test("a_chess960_game_keeps_its_first_position", () => {
  const initialFen = "nrbbqkrn/pppppppp/8/8/8/8/PPPPPPPP/NRBBQKRN w KQkq - 0 1";
  const game = readGame(row({ variant: "chess960", initialFen, moves: "f3 f6 Bf2 e5" }), "morphy")!;
  expect([game.rules, game.setup]).toEqual(["Chess960", initialFen]);
  // The third name is no legal move there: the game ends before it.
  expect(namesOf(game.setup, game.moves)).toEqual(["f3", "f6"]);
});

test("an_address_names_its_game_its_side_and_its_move", () => {
  expect(readLink("https://lichess.org/q7ZvsdUF")).toEqual({ id: "q7ZvsdUF", flipped: false });
  expect(readLink("https://lichess.org/q7ZvsdUF/black#30")).toEqual({ id: "q7ZvsdUF", flipped: true, move: 30 });
  // The address that a player has while they play holds four letters more.
  expect(readLink("https://lichess.org/q7ZvsdUFabcd")).toEqual({ id: "q7ZvsdUF", flipped: false });
  for (const page of ["https://lichess.org/training", "https://lichess.org/analysis", "https://lichess.org/@/thibault", "https://lichess.org/study/q7ZvsdUF"]) expect(readLink(page)).toBe(undefined);
});
