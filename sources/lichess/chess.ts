// The rules of chess that the extension needs, its own and small (no outside library): read a position (FEN) and a move as
// the sites write them (SAN), say which moves are legal, play one, and name it. It plays Chess960 too: a castle is kept as
// the king that goes onto its own rook, the one way that names it in both.
//
// A move is two letters, Chess.com's own code for one: the square that a piece leaves, then the one that it goes to, or
// for a promotion the piece and the direction. A whole game is then a short text, which the tree of moves (`tree.ts`), the
// records and a shared card all carry.

export type Side = "w" | "b";
/** A piece as FEN writes it: `P` for a white pawn, `n` for a black knight. */
export type Piece = string;

/** A move: squares from 0 (a1) to 63 (h8), and the piece that a pawn becomes (`q`, `n`, `r`, `b`). */
export interface Move {
  from: number;
  to: number;
  promo?: string;
}

/** A position: the pieces by square, whose turn it is, the rooks that may still castle, the square of a pawn taken in passing. */
export interface Position {
  board: (Piece | undefined)[];
  turn: Side;
  castles: number[];
  passing?: number;
  /** The number of the move that comes next, as people count them: 1 for the first of each side. */
  number: number;
  /** The two squares of the last move, as a board marks them: a castle's are the king's. */
  last?: { from: number; to: number };
}

export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const fileOf = (s: number): number => s & 7;
export const rankOf = (s: number): number => s >> 3;
export const other = (side: Side): Side => (side === "w" ? "b" : "w");
export const sideOf = (p: Piece): Side => (p >= "a" ? "b" : "w");
/** The name of a square: `e4`. */
export const nameOf = (s: number): string => "abcdefgh"[fileOf(s)]! + String(rankOf(s) + 1);
/** The piece of a kind (`k`) that `side` has: `K` or `k`. */
const pieceOf = (side: Side, kind: string): Piece => (side === "w" ? kind.toUpperCase() : kind);

/** The position that `fen` writes, or the start of a game for one that does not read. */
export function readFen(fen: string): Position {
  const [rows = "", turn, castles = "-", passing = "-", , number] = fen.trim().split(/\s+/);
  const board: (Piece | undefined)[] = Array<Piece | undefined>(64).fill(undefined);
  const lines = rows.split("/");
  if (lines.length !== 8) return readFen(START);
  for (const [i, line] of lines.entries()) {
    let file = 0;
    for (const c of line) {
      if (c >= "1" && c <= "8") file += Number(c);
      else if (/[pnbrqk]/i.test(c) && file < 8) board[(7 - i) * 8 + file++] = c;
    }
  }
  const rooks: number[] = [];
  for (const c of castles) {
    if (!/[a-hkq]/i.test(c)) continue;
    const side: Side = c < "a" ? "w" : "b";
    const row = side === "w" ? 0 : 56;
    const king = board.indexOf(pieceOf(side, "k"));
    const rook = pieceOf(side, "r");
    // `K` and `Q` name the outermost rook at that side of the king; a letter of a file (Chess960) names its own.
    const kind = c.toLowerCase();
    const files = kind === "k" ? [7, 6, 5, 4, 3, 2, 1] : kind === "q" ? [0, 1, 2, 3, 4, 5, 6] : [kind.charCodeAt(0) - 97];
    const at = files.map((f) => row + f).find((s) => board[s] === rook && (kind === "k" ? s > king : kind === "q" ? s < king : true));
    if (at !== undefined && king >= row && king < row + 8 && !rooks.includes(at)) rooks.push(at);
  }
  const there = /^[a-h][36]$/.test(passing) ? squareOf(passing) : undefined;
  return { board, turn: turn === "b" ? "b" : "w", castles: rooks, ...(there === undefined ? {} : { passing: there }), number: Math.max(1, Number(number) || 1) };
}

const squareOf = (name: string): number => (name.charCodeAt(1) - 49) * 8 + name.charCodeAt(0) - 97;

/** The pieces of a position as the first field of a FEN writes them: what a small board is drawn from. */
export function rowsOf(p: Position): string {
  const rows: string[] = [];
  for (let r = 7; r >= 0; r--) {
    let row = "";
    let free = 0;
    for (let f = 0; f < 8; f++) {
      const piece = p.board[r * 8 + f];
      if (!piece) free++;
      else {
        row += (free ? String(free) : "") + piece;
        free = 0;
      }
    }
    rows.push(row + (free ? String(free) : ""));
  }
  return rows.join("/");
}

/** Whether every square between two on a line, a column or a diagonal is empty. */
function open(board: Position["board"], from: number, to: number): boolean {
  const df = Math.sign(fileOf(to) - fileOf(from));
  const dr = Math.sign(rankOf(to) - rankOf(from));
  for (let s = from + df + dr * 8; s !== to; s += df + dr * 8) if (board[s]) return false;
  return true;
}

/** Whether the piece at `from` strikes `to`, whatever stands there: a pawn strikes at its two diagonals. */
function strikes(board: Position["board"], from: number, to: number): boolean {
  const piece = board[from];
  if (!piece || from === to) return false;
  const across = Math.abs(fileOf(to) - fileOf(from));
  const up = rankOf(to) - rankOf(from);
  const along = Math.abs(up);
  switch (piece.toLowerCase()) {
    case "p":
      return across === 1 && up === (sideOf(piece) === "w" ? 1 : -1);
    case "n":
      return (across === 1 && along === 2) || (across === 2 && along === 1);
    case "k":
      return across <= 1 && along <= 1;
    case "b":
      return across === along && open(board, from, to);
    case "r":
      return (across === 0 || along === 0) && open(board, from, to);
    default:
      return (across === along || across === 0 || along === 0) && open(board, from, to);
  }
}

/** Whether a piece of `by` strikes `square`. */
function struck(board: Position["board"], square: number, by: Side): boolean {
  for (let s = 0; s < 64; s++) {
    const piece = board[s];
    if (piece && sideOf(piece) === by && strikes(board, s, square)) return true;
  }
  return false;
}

/** The square of the king of the side to move while it is in check. */
export function checked(p: Position): number | undefined {
  const king = p.board.indexOf(pieceOf(p.turn, "k"));
  return king >= 0 && struck(p.board, king, other(p.turn)) ? king : undefined;
}

/** Whether `m` is a castle: the king goes onto a rook of its own. */
const castles = (p: Position, m: Move): boolean => p.board[m.from]?.toLowerCase() === "k" && p.board[m.to] === pieceOf(sideOf(p.board[m.from]!), "r");

/** Where the king and the rook of a castle land: on the g and f files, or on the c and d files. */
const landing = (m: Move): { king: number; rook: number } => {
  const row = m.from & 56;
  return m.to > m.from ? { king: row + 6, rook: row + 5 } : { king: row + 2, rook: row + 3 };
};

/** Whether the piece at `from` goes to `to` by its own way of moving, its king's safety aside. */
function reaches(p: Position, from: number, to: number): boolean {
  const piece = p.board[from]!;
  const there = p.board[to];
  if (there && sideOf(there) === p.turn) return castles(p, { from, to }) && mayCastle(p, { from, to });
  if (piece.toLowerCase() !== "p") return strikes(p.board, from, to);
  if (strikes(p.board, from, to)) return there !== undefined || to === p.passing;
  const up = p.turn === "w" ? 8 : -8;
  if (there) return false;
  return to === from + up || (to === from + up * 2 && rankOf(from) === (p.turn === "w" ? 1 : 6) && !p.board[from + up]);
}

/** Whether nothing stands between a king and its rook's landing, and no piece strikes the king's way. */
function mayCastle(p: Position, m: Move): boolean {
  if (!p.castles.includes(m.to)) return false;
  const land = landing(m);
  const low = Math.min(m.from, m.to, land.king, land.rook);
  const high = Math.max(m.from, m.to, land.king, land.rook);
  // Only the squares that the king and the rook cross or land on: each walks from its own place to its landing.
  const crossed = (s: number) => (s - m.from) * (s - land.king) <= 0 || (s - m.to) * (s - land.rook) <= 0;
  for (let s = low; s <= high; s++) if (s !== m.from && s !== m.to && crossed(s) && p.board[s]) return false;
  const without = [...p.board];
  without[m.from] = undefined;
  for (let s = Math.min(m.from, land.king); s <= Math.max(m.from, land.king); s++) if (struck(without, s, other(p.turn))) return false;
  return true;
}

/** The position after `m`, which is taken as legal. */
export function play(p: Position, m: Move): Position {
  const board = [...p.board];
  const piece = board[m.from]!;
  const kind = piece.toLowerCase();
  const castle = castles(p, m);
  board[m.from] = undefined;
  if (castle) {
    const land = landing(m);
    const rook = board[m.to];
    board[m.to] = undefined;
    board[land.king] = piece;
    board[land.rook] = rook;
  } else {
    // A pawn that goes to the square of a pawn just passed takes that pawn, which stands beside it.
    if (kind === "p" && m.to === p.passing) board[m.to + (p.turn === "w" ? -8 : 8)] = undefined;
    board[m.to] = m.promo ? pieceOf(p.turn, m.promo) : piece;
  }
  const home = p.turn === "w" ? 0 : 7;
  return {
    board,
    turn: other(p.turn),
    castles: p.castles.filter((rook) => rook !== m.from && rook !== m.to && !(kind === "k" && rankOf(rook) === home)),
    ...(kind === "p" && Math.abs(m.to - m.from) === 16 ? { passing: (m.from + m.to) / 2 } : {}),
    number: p.number + (p.turn === "b" ? 1 : 0),
    last: { from: m.from, to: castle ? landing(m).king : m.to },
  };
}

/** Whether `m` leaves the king of its side out of check. */
function safe(p: Position, m: Move): boolean {
  const board = play(p, m).board;
  const king = board.indexOf(pieceOf(p.turn, "k"));
  return king < 0 || !struck(board, king, other(p.turn));
}

/** Whether the piece at `from` may go to `to` now. */
export function legal(p: Position, from: number, to: number): boolean {
  const piece = p.board[from];
  return !!piece && from !== to && sideOf(piece) === p.turn && reaches(p, from, to) && safe(p, { from, to });
}

/** Every square that the piece at `from` may go to. A castle is there as the rook's square, and as the king's landing when that is two squares or more away. */
export function goals(p: Position, from: number): number[] {
  const all: number[] = [];
  for (let to = 0; to < 64; to++) if (legal(p, from, to)) all.push(to);
  for (const rook of all.filter((to) => castles(p, { from, to }))) {
    const { king } = landing({ from, to: rook });
    if (Math.abs(king - from) > 1 && !all.includes(king)) all.push(king);
  }
  return all;
}

/** Whether a pawn that goes from `from` to `to` becomes another piece. */
export const promotes = (p: Position, from: number, to: number): boolean => p.board[from]?.toLowerCase() === "p" && (rankOf(to) === 0 || rankOf(to) === 7);

/** The legal move from `from` to `to` in its one way of writing (a castle onto the rook), or none. */
export function moveTo(p: Position, from: number, to: number, promo?: string): Move | undefined {
  if (legal(p, from, to)) return promotes(p, from, to) ? { from, to, promo: promo ?? "q" } : { from, to };
  if (p.board[from]?.toLowerCase() !== "k") return undefined;
  const rook = p.castles.find((r) => rankOf(r) === rankOf(from) && landing({ from, to: r }).king === to && legal(p, from, r));
  return rook === undefined ? undefined : { from, to: rook };
}

/** The move that `san` names in `p`: `Nf3`, `exd8=Q+`, `O-O`. None when no piece can play it. */
export function readSan(p: Position, san: string): Move | undefined {
  const king = p.board.indexOf(pieceOf(p.turn, "k"));
  const castle = /^[O0]-[O0](-[O0])?/.exec(san);
  if (castle) {
    const rook = p.castles.find((r) => rankOf(r) === rankOf(king) && (castle[1] ? r < king : r > king));
    return rook !== undefined && legal(p, king, rook) ? { from: king, to: rook } : undefined;
  }
  const read = /^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([QRBN]))?[+#]?/.exec(san);
  if (!read) return undefined;
  const [, kind = "P", file, rank, goal, promo] = read;
  const to = squareOf(goal!);
  const piece = pieceOf(p.turn, kind.toLowerCase());
  const able: number[] = [];
  for (let s = 0; s < 64; s++) {
    if (p.board[s] !== piece || (file && fileOf(s) !== file.charCodeAt(0) - 97) || (rank && rankOf(s) !== Number(rank) - 1)) continue;
    if (reaches(p, s, to) && !castles(p, { from: s, to })) able.push(s);
  }
  // Two pieces that go there: the one that is pinned to its king may not.
  const from = able.length > 1 ? able.find((s) => safe(p, { from: s, to })) : able[0];
  if (from === undefined) return undefined;
  return promotes(p, from, to) ? { from, to, promo: (promo ?? "Q").toLowerCase() } : { from, to };
}

/** The name of the legal move `m` in `p`, as chess players write it: `Nbd7`, `exd8=Q+`, `O-O-O`, `Qh7#`. */
export function sanOf(p: Position, m: Move): string {
  const after = play(p, m);
  const check = checked(after) === undefined ? "" : stuck(after) ? "#" : "+";
  if (castles(p, m)) return (m.to > m.from ? "O-O" : "O-O-O") + check;
  const piece = p.board[m.from]!;
  const kind = piece.toUpperCase();
  const takes = p.board[m.to] !== undefined || (kind === "P" && m.to === p.passing);
  if (kind === "P") return (takes ? `${nameOf(m.from)[0]}x` : "") + nameOf(m.to) + (m.promo ? `=${m.promo.toUpperCase()}` : "") + check;
  const twins: number[] = [];
  for (let s = 0; s < 64; s++) if (s !== m.from && p.board[s] === piece && legal(p, s, m.to)) twins.push(s);
  // The file tells two pieces apart, else the rank, else both.
  const [file, rank] = [...nameOf(m.from)];
  const which = twins.length === 0 ? "" : !twins.some((s) => fileOf(s) === fileOf(m.from)) ? file! : !twins.some((s) => rankOf(s) === rankOf(m.from)) ? rank! : file! + rank!;
  return kind + which + (takes ? "x" : "") + nameOf(m.to) + check;
}

/** Whether the side to move has no legal move: a mate when it is in check, else a stalemate. */
export function stuck(p: Position): boolean {
  for (let from = 0; from < 64; from++) {
    const piece = p.board[from];
    if (!piece || sideOf(piece) !== p.turn) continue;
    for (let to = 0; to < 64; to++) if (legal(p, from, to)) return false;
  }
  return true;
}

/** Chess.com's letters for a square, then for a promotion: the piece (`PROMO`) and the direction, three letters each. */
const LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?{~}(^)[_]@#$";
const PROMO = "qnrb";

/** A move as its two letters. */
export function lettersOf(m: Move): string {
  const to = m.promo ? 64 + PROMO.indexOf(m.promo) * 3 + fileOf(m.to) - fileOf(m.from) + 1 : m.to;
  return LETTERS[m.from]! + LETTERS[to]!;
}

/** The move that two letters write, or none for letters that write no move. */
export function moveOf(pair: string): Move | undefined {
  const from = LETTERS.indexOf(pair[0] ?? " ");
  const to = LETTERS.indexOf(pair[1] ?? " ");
  if (from < 0 || from > 63 || to < 0) return undefined;
  if (to < 64) return { from, to };
  if (rankOf(from) !== 6 && rankOf(from) !== 1) return undefined;
  const goal = from + (rankOf(from) === 1 ? -8 : 8) + ((to - 64) % 3) - 1;
  return { from, to: goal, promo: PROMO[Math.floor((to - 64) / 3)]! };
}

/** The game kept as letters from what a site gives: its moves in turn, each read in the position before it. It ends at the first that is not legal. */
export function gameOf<T>(setup: string, moves: readonly T[], read: (p: Position, move: T) => Move | undefined): { letters: string; end: Position } {
  let p = readFen(setup);
  let letters = "";
  for (const one of moves) {
    const m = read(p, one);
    if (!m) break;
    letters += lettersOf(m);
    p = play(p, m);
  }
  return { letters, end: p };
}

/** The moves of Chess.com's own text, two letters each, as `gameOf` reads them: a castle there is the king's landing. */
export const pairsOf = (text: string): string[] => text.match(/../g) ?? [];
export function readPair(p: Position, pair: string): Move | undefined {
  const m = moveOf(pair);
  return m && moveTo(p, m.from, m.to, m.promo);
}

/** The lines walked last, each as its positions, and the names of its moves once asked: a view draws the same line many times. */
const walked = new Map<string, { at: Position[]; names?: string[] }>();
const MOST_WALKED = 64;

function walk(setup: string | undefined, letters: string): { at: Position[]; names?: string[] } {
  const key = `${setup ?? ""}|${letters}`;
  const known = walked.get(key);
  if (known) return known;
  const at = [readFen(setup ?? START)];
  for (const pair of pairsOf(letters)) {
    const here = at[at.length - 1]!;
    const m = moveOf(pair);
    // A card's moves come from another device: a line stops at letters that move no piece of the side whose turn it is.
    const piece = m && here.board[m.from];
    if (!m || !piece || sideOf(piece) !== here.turn) break;
    at.push(play(here, m));
  }
  if (walked.size >= MOST_WALKED) walked.delete(walked.keys().next().value!);
  const line = { at };
  walked.set(key, line);
  return line;
}

/** The position after the first `n` moves of `letters`, from `setup` (a FEN; none for the usual start). */
export function replay(setup: string | undefined, letters: string, n: number): Position {
  const { at } = walk(setup, letters);
  return at[Math.max(0, Math.min(at.length - 1, n))]!;
}

/** The names of the moves of `letters`, in order. */
export function namesOf(setup: string | undefined, letters: string): string[] {
  const line = walk(setup, letters);
  line.names ??= line.at.slice(1).map((_, i) => sanOf(line.at[i]!, moveOf(letters.slice(i * 2, i * 2 + 2))!));
  return line.names;
}

/** The place after `n` moves as chess players say it: `12. Nf3` after White's move, `12… Nf6` after Black's, `Start` before the first. */
export function placeOf(setup: string | undefined, letters: string, n: number): string {
  const name = namesOf(setup, letters)[n - 1];
  if (n <= 0 || !name) return "Start";
  const before = replay(setup, letters, n - 1);
  return `${before.number}${before.turn === "w" ? "." : "…"} ${name}`;
}
