// The component: the board that a shared card draws on each member's device, inside the frame that Moyo draws. It starts at
// the shared place with its marks. The bar under it steps through the moves and turns the board, and when the sender played
// variations, their tree shows under the bar and a press on it goes to a move, as in the game's pane. It only shows:
// nothing it does reaches anyone else. Its values come with the card (`paneProps()`, `card.ts`).
import { signal, View } from "nsh";
import { keys, paneProps, start } from "moyo/kit";
import { type BoardProps, PAD, sound, treeOf, underOf } from "./card";
import { placeOf, replay } from "./chess";
import { Board } from "./chessboard";
import { Glass, Line } from "./parts";
import { endOf, keyOf, layout, movesOf, nextOf, settle, type Spot } from "./tree";
import { TreeView } from "./treeview";

export function SharedBoard(props: { board: BoardProps }) {
  const read = treeOf(props.board);
  // A card that no pane made could name a variation that leaves itself: its game shows alone.
  const tree = sound(read.tree) ? read.tree : { ...read.tree, branches: [] };
  const shared = settle(tree, read.spot);
  const at = signal<Spot>(shared);
  const flipped = signal(props.board.flipped === true);
  const go = (spot: Spot) => at.set(settle(tree, spot));
  const varied = tree.branches.length > 0;
  /** The board's side: the frame's width, or what its height leaves over the bar and the tree. */
  const side = signal(0);
  const under = underOf(layout(tree).rows);
  const next = () => {
    const here = at();
    // At the end of the game's own moves, a variation that starts there goes on.
    if (here.move < endOf(tree, here.line)) return go({ line: here.line, move: here.move + 1 });
    const on = nextOf(tree, here)[0];
    if (on) go({ line: on.id, move: here.move + 1 });
  };
  const before = () => go({ line: at().line, move: at().move - 1 });
  // Moyo gives a board in a chat these two, while its message is selected.
  keys({ left: { word: "move", label: "The move before", run: before }, right: { word: "move", label: "The move after", run: next } });
  const place = () => placeOf(tree.setup, movesOf(tree, at().line), at().move);
  /** The number of the last move of the line shown: a reader sees how much of it is left. */
  const last = () => placeOf(tree.setup, movesOf(tree, at().line), endOf(tree, at().line)).split(/[.…]/)[0];
  const words = () => (keyOf(at()) === keyOf(shared) ? `${place()}, as shared` : at().move === 0 ? place() : `${place()} of ${last()}`);
  return (
    <View style={{ flex: 1, alignItems: "center" }} onLayout={(e) => side.set(Math.max(0, Math.min(e.bounds.size.width, e.bounds.size.height - under)))}>
      <View style={{ width: side(), height: side() }}>
        <Board position={replay(tree.setup, movesOf(tree, at().line), at().move)} marks={props.board.marks?.[keyOf(at())]} flipped={flipped()} name={`The board at ${place()}`} />
      </View>
      {/* What the frame's height leaves under the board is shared above and under the bar: the bar never sits against the board with empty room under it. */}
      <View style={{ flex: 1, alignSelf: "stretch", justifyContent: "center", gap: PAD, paddingHorizontal: PAD, paddingVertical: PAD }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Glass text="‹" name="The move before" onPress={before} />
          <View style={{ flex: 1 }}>
            <Line text={words()} bold center lines={1} />
          </View>
          <Glass icon="arrow-up-down" name="Turn the board" onPress={() => flipped.set(!flipped())} />
          <Glass text="›" name="The move after" onPress={next} />
        </View>
        <If when={varied}>
          <TreeView tree={tree} spot={at()} onGo={go} />
        </If>
      </View>
    </View>
  );
}

start(() => <SharedBoard board={paneProps() as unknown as BoardProps} />);
