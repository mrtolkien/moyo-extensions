// OGS's component: the board that a shared card draws on each member's device, inside the frame that Moyo draws. It starts at
// the shared place with its marks. The bar under it steps through the moves, and when the sender played variations, their tree
// shows under the bar and a press on it goes to a move, as in the game's pane. It only shows: nothing it does reaches anyone
// else, and Moyo grants a chat's component no call that would. Its values come with the card (`paneProps()`, `card.ts`).
import { signal, View } from "nsh";
import { keys, paneProps, start } from "moyo/kit";
import { type BoardProps, PAD, treeOf, underOf } from "./card";
import { type Mark, replay } from "./go";
import { GoBoard } from "./goban";
import { Glass, Line } from "./parts";
import { endOf, keyOf, layout, movesOf, nextOf, settle, type Spot } from "./tree";
import { TreeView } from "./treeview";

export type { BoardProps } from "./card";

export function SharedBoard(props: { board: BoardProps }) {
  const { tree, spot: shared } = treeOf(props.board);
  const at = signal<Spot>(settle(tree, shared));
  const go = (spot: Spot) => at.set(settle(tree, spot));
  const marks = (): Mark[] | undefined => (keyOf(at()) === keyOf(settle(tree, shared)) ? props.board.marks : props.board.marked?.[keyOf(at())]);
  const varied = tree.branches.length > 0;
  const rows = layout(tree).rows;
  /** The board's side: the frame's width, or what its height leaves over the bar and the tree. */
  const side = signal(0);
  const under = underOf(rows);
  const next = () => {
    const here = at();
    // At the end of the game's own moves shown, a variation that starts there goes on.
    if (here.move < endOf(tree, here.line)) return go({ line: here.line, move: here.move + 1 });
    const on = nextOf(tree, here)[0];
    if (on) go({ line: on.id, move: here.move + 1 });
  };
  const before = () => go({ line: at().line, move: at().move - 1 });
  // Moyo gives a board in a chat these two, while its message is selected.
  keys({ left: { word: "move", label: "The move before", run: before }, right: { word: "move", label: "The move after", run: next } });
  const words = () => (keyOf(at()) === keyOf(settle(tree, shared)) ? `Move ${at().move}, as shared` : `Move ${at().move} of ${endOf(tree, at().line)}`);
  return (
    <View style={{ flex: 1, alignItems: "center" }} onLayout={(e) => side.set(Math.max(0, Math.min(e.bounds.size.width, e.bounds.size.height - under)))}>
      <View style={{ width: side(), height: side() }}>
        <GoBoard position={replay(props.board.size, movesOf(tree, at().line), at().move, props.board.setup)} marks={marks()} name={`The board at move ${at().move}`} />
      </View>
      {/* What the frame's height leaves under the board is shared above and under the bar: the bar never sits against the board with empty room under it. */}
      <View style={{ flex: 1, alignSelf: "stretch", justifyContent: "center", gap: PAD, paddingHorizontal: PAD, paddingVertical: PAD }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Glass text="‹" name="The move before" onPress={before} />
          <View style={{ flex: 1 }}>
            <Line text={words()} bold center lines={1} />
          </View>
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
