// What `site.ts` reads of Chess.com: a game with each way of ending, its clock, its opening, and the addresses that name a
// game. Run here after `just extension-kit` on this folder: `nsh test site.test.ts`.
import { expect, open, test } from "nsh/test";
import { namesOf } from "./chess";
import { host, OPERA as NAMES } from "./host.fixture";
import { openingOf, readGame, readLink } from "./site";
import { network, row } from "./site.fixture";

test("a_game_says_how_it_ended_for_the_player", () => {
  const ends = (white: string, black: string, more: object = {}) => readGame(row({ white: { username: "Morphy", result: white }, black: { username: "Duke", result: black }, ...more }), "morphy")?.result;
  expect(ends("win", "checkmated")).toBe("Won by checkmate");
  expect(ends("resigned", "win")).toBe("Lost by resignation");
  expect(ends("timeout", "win")).toBe("Lost on time");
  expect(ends("repetition", "repetition")).toBe("Draw by repetition");
  expect(ends("50move", "50move")).toBe("Draw by the 50-move rule");
  expect(ends("timevsinsufficient", "timevsinsufficient")).toBe("Draw on time");
  // A word that the site adds one day: the game still says who won.
  expect(ends("win", "somethingnew")).toBe("Won");
  expect(ends("win", "checkmated", { rules: "bughouse" })).toBe(undefined);
});

test("the_sites_letters_and_its_castles_read_as_the_moves", () => {
  const game = readGame(row(), "morphy")!;
  expect(namesOf(game.setup, game.moves)).toEqual(NAMES);
  const theirs = readGame(row(), "duke")!;
  expect([theirs.side, theirs.opponent, theirs.rating, theirs.outcome]).toEqual(["b", "Morphy", 2690, "lost"]);
});

test("a_clock_reads_as_players_say_it", () => {
  const clock = (time_control: string | undefined, time_class?: string) => readGame(row({ time_control, time_class }), "morphy")!.clock;
  expect(clock("180+2", "blitz")).toBe("3+2 blitz");
  expect(clock("30", "bullet")).toBe("½+0 bullet");
  expect(clock("1/259200", "daily")).toBe("3 days/move");
  expect(clock("-", "daily")).toBe("daily");
});

test("an_opening_is_the_words_before_its_moves", () => {
  const at = (page: string) => openingOf(`https://www.chess.com/openings/${page}`);
  expect(at("Reti-Opening-1...d5-2.e3-g6")).toBe("Reti Opening");
  expect(at("Philidor-Defense-3.d4-Bg4")).toBe("Philidor Defense");
  // A name that holds a move of its own.
  expect(at("Modern-Defense-with-1-e4-2.d4-Bg7-3.c3-c6")).toBe("Modern Defense");
  expect(at("Modern-Defense-Three-Pawns-Attack-with-2-f4...Bg7-3.Nf3")).toBe("Modern Defense Three Pawns Attack");
  expect(at("Kings-Pawn-Opening")).toBe("Kings Pawn Opening");
  expect([at("Undefined"), openingOf(undefined)]).toEqual([undefined, undefined]);
});

test("an_address_names_its_game_its_side_and_its_move", () => {
  const live = { id: "live/190705388326", flipped: false };
  for (const page of ["game/live/190705388326", "live/game/190705388326", "analysis/game/live/190705388326", "analysis/game/live/190705388326/review"]) expect(readLink(`https://www.chess.com/${page}`)).toEqual(live);
  expect(readLink("https://chess.com/game/190705388326")).toEqual({ id: "190705388326", flipped: false });
  expect(readLink("https://www.chess.com/game/daily/1034198172?move=30&flip=true")).toEqual({ id: "daily/1034198172", flipped: true, move: 30 });
  for (const page of ["https://www.chess.com/member/erik", "https://www.chess.com/puzzles/problem/7", "https://www.chess.com/game/live/x"]) expect(readLink(page)).toBe(undefined);
});

test("a_link_to_a_game_that_nobody_won_or_drew_says_so_in_the_sites_words", async () => {
  const answers: { card: { text?: string } | null }[] = [];
  const h = host();
  const app = await open("./main.tsx", {
    width: 400,
    height: 300,
    host: { ...h, params: { view: "@link", link: { url: "https://www.chess.com/game/live/9" } }, handlers: { ...h.handlers, "ext.linked": (data: unknown) => (answers.push(JSON.parse(String(data))), "null") } },
    network: network as never,
  });
  await app.waitUntil(() => answers.length === 1);
  expect(answers[0]!.card?.text).toBe("Double forfeit");
});
