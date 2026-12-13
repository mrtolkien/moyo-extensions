// OGS's component: the board that a shared card draws on each member's device, inside the frame that Moyo draws. It starts at
// the shared move with its marks, and its arrows step through the game there: nothing it does reaches anyone else. Its
// values come with the card (`paneProps()`): the board's size, the moves as letters, the move shown, and its marks.
import { signal, View } from "nsh";
import { paneProps, start } from "moyo/kit";
import { type Mark, movesOfLetters, replay, type Setup, type Stone } from "./go";
import { GoBoard } from "./goban";
import { Btn, Line } from "./parts";

/** What a shared board's card carries for its component: 8 KB at most. */
export interface BoardProps {
  size: number;
  /** The game's moves to the one shown and a little past it, as letters (`lettersOf`). */
  moves: string;
  move: number;
  marks?: Mark[];
  /** Who played the first move, when it was White. */
  first?: Stone;
  /** A handicap's stones. */
  setup?: Setup;
}

/** The height of the row of arrows under the board, its gap included. */
const ARROWS = 36;

export function SharedBoard(props: { board: BoardProps }) {
  const moves = movesOfLetters(props.board.moves, props.board.first === "w" ? "w" : "b");
  const at = signal(Math.min(props.board.move, moves.length));
  /** The board's side: the frame is square, so the board leaves room for the arrows under it. */
  const side = signal(0);
  return (
    <View
      style={{ flex: 1, gap: 4, alignItems: "center" }}
      onLayout={(e) => side.set(Math.max(0, Math.min(e.bounds.size.width, e.bounds.size.height - ARROWS)))}
    >
      <View style={{ width: side(), height: side() }}>
        <GoBoard position={replay(props.board.size, moves, at(), props.board.setup)} marks={at() === props.board.move ? props.board.marks : undefined} name={`The board at move ${at()}`} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "stretch" }}>
        <Btn text="‹" name="The move before" onPress={() => at.set(Math.max(0, at() - 1))} />
        <View style={{ flex: 1 }}>
          <Line text={at() === props.board.move ? `Move ${at()}, as shared` : `Move ${at()} of ${moves.length}`} under center />
        </View>
        <Btn text="›" name="The move after" onPress={() => at.set(Math.min(moves.length, at() + 1))} />
      </View>
    </View>
  );
}

start(() => <SharedBoard board={paneProps() as unknown as BoardProps} />);
