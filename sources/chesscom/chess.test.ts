// The rules of chess (`chess.ts`): how many games of a few moves there are from known positions, the moves with rules of
// their own, the names of moves, and a whole game read as each site writes it. Run here after `just extension-kit` on this
// folder: `nsh test chess.test.ts`.
import { expect, test } from "nsh/test";
import { checked, gameOf, goals, legal, lettersOf, moveOf, moveTo, nameOf, namesOf, pairsOf, placeOf, play, type Position, promotes, readFen, readPair, readSan, replay, rowsOf, sanOf, sideOf, START, stuck } from "./chess";
import { LETTERS, OPERA } from "./host.fixture";

const at = (name: string) => (name.charCodeAt(1) - 49) * 8 + name.charCodeAt(0) - 97;

/** How many ways `depth` moves can be played from `p`: a count that chess programs publish to check their rules. */
function ways(p: Position, depth: number): number {
  let n = 0;
  for (let from = 0; from < 64; from++) {
    const piece = p.board[from];
    if (!piece || sideOf(piece) !== p.turn) continue;
    for (let to = 0; to < 64; to++) {
      if (!legal(p, from, to)) continue;
      for (const promo of promotes(p, from, to) ? ["q", "n", "r", "b"] : [undefined]) n += depth === 1 ? 1 : ways(play(p, promo ? { from, to, promo } : { from, to }), depth - 1);
    }
  }
  return n;
}

test("known_positions_have_as_many_ways_to_play_as_published", () => {
  expect(ways(readFen(START), 2)).toBe(400);
  // Castles, a pin and a pawn taken in passing, all at once ("Kiwipete").
  expect(ways(readFen("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1"), 2)).toBe(2039);
  expect(ways(readFen("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1"), 3)).toBe(2812);
  // Promotions with a check.
  expect(ways(readFen("rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8"), 2)).toBe(1486);
  // Chess960, whose rooks are named by their files.
  expect(ways(readFen("bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9"), 2)).toBe(528);
});

test("a_whole_game_reads_by_its_names_and_by_its_letters", () => {
  expect(namesOf(undefined, LETTERS)).toEqual(OPERA);
  const end = replay(undefined, LETTERS, 33);
  expect(rowsOf(end)).toBe("1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5");
  expect([nameOf(checked(end)!), stuck(end)]).toEqual(["e8", true]);
  expect(placeOf(undefined, LETTERS, 0)).toBe("Start");
  expect(placeOf(undefined, LETTERS, 23)).toBe("12. O-O-O");
  expect(placeOf(undefined, LETTERS, 24)).toBe("12… Rd8");
  // A castle's marks are the king's two squares.
  expect(replay(undefined, LETTERS, 23).last).toEqual({ from: at("e1"), to: at("c1") });
});

test("chess_com_writes_a_castle_as_the_kings_landing_and_it_is_kept_as_the_rook", () => {
  const setup = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
  // e1g1 and e8c8, as the site gives them.
  const read = gameOf(setup, pairsOf("eg86"), readPair);
  expect(namesOf(setup, read.letters)).toEqual(["O-O", "O-O-O"]);
  expect(read.letters).toBe(lettersOf({ from: at("e1"), to: at("h1") }) + lettersOf({ from: at("e8"), to: at("a8") }));
});

test("a_castle_is_refused_through_a_check_and_once_the_king_moved", () => {
  const struck = readFen("4kr2/8/8/8/8/8/8/4K2R w K - 0 1");
  expect(moveTo(struck, at("e1"), at("g1"))).toBe(undefined);
  const free = readFen("4k3/8/8/8/8/8/8/4K2R w K - 0 1");
  expect(goals(free, at("e1")).map(nameOf)).toContain("g1");
  const back = ["Ke2", "Ke7", "Ke1", "Ke8"].reduce((p, san) => play(p, readSan(p, san)!), free);
  expect(readSan(back, "O-O")).toBe(undefined);
});

test("a_pawn_that_passes_is_taken_at_once_or_not_at_all", () => {
  const p = ["e4", "a6", "e5", "d5"].reduce((one, san) => play(one, readSan(one, san)!), readFen(START));
  const taken = play(p, readSan(p, "exd6")!);
  expect(taken.board[at("d5")]).toBe(undefined);
  const later = ["h3", "h6"].reduce((one, san) => play(one, readSan(one, san)!), p);
  expect(readSan(later, "exd6")).toBe(undefined);
});

test("a_promotion_keeps_its_piece_in_its_two_letters", () => {
  // Every piece in every direction has letters of its own, the last ones of the code included.
  const all = ["q", "n", "r", "b"].flatMap((promo) => ["c8", "d8", "e8"].map((to) => lettersOf({ from: at("d7"), to: at(to), promo })));
  expect(all.map((l) => l[1]).join("")).toBe("{~}(^)[_]@#$");
  const p = readFen("3r4/2P1P3/8/8/8/k7/8/K7 w - - 0 60");
  for (const san of ["cxd8=N", "exd8=Q", "c8=R", "e8=B"]) {
    const m = readSan(p, san)!;
    expect(lettersOf(m).length).toBe(2);
    expect(moveOf(lettersOf(m))).toEqual(m);
    expect(sanOf(p, m)).toBe(san);
  }
});

test("two_pieces_that_go_to_one_square_are_told_apart", () => {
  const p = readFen("4k3/8/8/R7/8/8/8/R3K2R w - - 0 1");
  expect(sanOf(p, { from: at("a1"), to: at("a3") })).toBe("R1a3");
  expect(sanOf(p, { from: at("a1"), to: at("d1") })).toBe("Rd1");
  // A knight that is pinned to its king is no second one: the other's move needs no file, and names it alone.
  const pinned = readFen("4r1k1/8/8/8/8/2N1N3/8/4K3 w - - 0 1");
  expect(sanOf(pinned, { from: at("c3"), to: at("d5") })).toBe("Nd5");
  expect(readSan(pinned, "Nd5")).toEqual({ from: at("c3"), to: at("d5") });
});

test("letters_that_write_no_legal_move_end_the_line", () => {
  expect(gameOf(START, ["e4", "e5", "Qh8", "Nc6"], readSan).letters.length).toBe(4);
  // A card's text comes from another device: a line stops there, and a board still shows.
  expect(rowsOf(replay(undefined, "mC\u0000\u0000zz", 9))).toBe("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR");
  expect(rowsOf(readFen("not a position"))).toBe(START.split(" ")[0]);
});
