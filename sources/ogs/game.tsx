// A game of OGS in a pane of its own: who played and how it ended, the board at a move, a bar to go through the moves, the
// tree of the moves with the variations that the person played, the marks of OGS's own tools, and a note at a move, all
// kept with the game on every device of theirs (`study.ts`). A stone played on the board starts a variation, or goes on
// with the one shown. The left and right arrows step through the moves, as on OGS. The main button shares the board at
// the place shown, with its tree, in the chat in use; the button beside it asks which chat. The card carries a still
// picture, and OGS's `board` component draws it live on the devices of members who agreed.
import { Scroll, signal, View } from "nsh";
import { Input } from "nsh/base";
import { Button, chatInUse, look, paneProps, shareCard, start } from "moyo/kit";
import { fetchMoves, type Game, keepMoves, keptGame } from "./api";
import { boardProps, ratioOf } from "./card";
import { type At, legal, type Mark, type Move, movesOfLetters, other, replay, type Stone } from "./go";
import { GoBoard, stillOf } from "./goban";
import { Chip, Glass, Group, Line } from "./parts";
import { emptyStudy, loadStudy, saveStudy, type Study } from "./study";
import { endOf, keyOf, layout, movesOf, nextOf, playAt, settle, type Spot, type Tree, treeHeight } from "./tree";
import { TreeView } from "./treeview";

/** What a press on the board puts: a stone of a variation, or a mark. */
export type Tool = "play" | "triangle" | "square" | "circle" | "cross" | "label";

const TOOLS: { tool: Tool; name: string; glyph: string }[] = [
  { tool: "play", name: "Play stones", glyph: "●" },
  { tool: "triangle", name: "Triangle", glyph: "△" },
  { tool: "square", name: "Square", glyph: "□" },
  { tool: "circle", name: "Circle", glyph: "○" },
  { tool: "cross", name: "Cross", glyph: "✕" },
  { tool: "label", name: "Letter", glyph: "A" },
];

/** The marks after a press with `tool` at `at`: the same mark there goes, another takes its place. A letter takes the next free. */
export function marked(marks: readonly Mark[], tool: Exclude<Tool, "play">, at: At): Mark[] {
  const here = marks.find((m) => m.x === at.x && m.y === at.y);
  const rest = marks.filter((m) => m !== here);
  if (here && here.kind === tool) return rest;
  if (tool === "label") {
    const used = new Set(marks.flatMap((m) => (m.kind === "label" ? [m.text] : [])));
    const text = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].find((l) => !used.has(l)) ?? "?";
    return [...rest, { ...at, kind: "label", text }];
  }
  return [...rest, { ...at, kind: tool }];
}

/**
 * What the pane shows beside the board, in points of height, but for the tree, whose height follows its rows: the players'
 * row, the bar, the tools, the note and the share buttons, with their gaps. The board takes what is left of the pane's height, `BOARD_LEAST` at least, so that
 * the share buttons are in view with no scroll on a desktop's pane.
 */
const UNDER = 346;
const BOARD_LEAST = 240;

function GamePane(props: { id: number }) {
  const L = look();
  const game = signal<Game | null | undefined>(undefined);
  const moves = signal<Move[]>([]);
  const at = signal<Spot>({ line: "", move: 0 });
  const tool = signal<Tool>("play");
  const study = signal<Study>(emptyStudy());
  const said = signal<string | undefined>(undefined);
  let width = 0;
  let bar = 0;
  /** The pane's height, once laid out: the board is no larger than what leaves the rows under it in view. */
  const room = signal(0);

  void (async () => {
    const g = await keptGame(props.id).catch(() => undefined);
    game.set(g ?? null);
    if (!g) return;
    study.set(await loadStudy(g.id).catch(() => emptyStudy()));
    let known: Game = g;
    if (g.moves === undefined) {
      const fetched = await fetchMoves(g.id).catch(() => undefined);
      if (fetched) {
        known = { ...g, ...fetched };
        game.set(known);
        void keepMoves(g, fetched).catch(() => undefined);
      }
    }
    const all = movesOfLetters(known.moves ?? "", known.first ?? "b");
    moves.set(all);
    at.set({ line: "", move: all.length });
  })();

  let saving: ReturnType<typeof setTimeout> | undefined;
  /** Keeps the study: at once for a mark or a stone, which a pane closed right after must not lose; a note once typing rests. */
  const keep = (next: Study, typing = false) => {
    study.set(next);
    clearTimeout(saving);
    const save = () => void saveStudy(props.id, study()).catch(() => said.set("This study could not be kept here."));
    if (typing) saving = setTimeout(save, 400);
    else save();
  };

  /** Who plays the game's first move: White after a handicap. */
  const firstColour = (): Stone => game()?.first ?? "b";
  const tree = (): Tree => ({ trunk: moves(), branches: study().branches ?? [], first: firstColour() });
  /** The moves of the line shown, from the board's first. */
  const line = (): Move[] => movesOf(tree(), at().line);
  const shown = () => replay(game()?.size ?? 9, line(), at().move, game()?.setup);
  const key = () => keyOf(at());
  const marks = (): Mark[] => study().marks[key()] ?? [];
  const go = (spot: Spot) => at.set(settle(tree(), spot));
  const end = () => endOf(tree(), at().line);

  const pressBoard = (e: { position: { x: number; y: number } }) => {
    const size = game()?.size ?? 9;
    if (width <= 0) return;
    const pad = width / (size + 1);
    const step = (width - pad * 2) / (size - 1);
    const point = { x: Math.round((e.position.x - pad) / step), y: Math.round((e.position.y - pad) / step) };
    if (point.x < 0 || point.y < 0 || point.x >= size || point.y >= size) return;
    const t = tool();
    if (t !== "play") return keep({ ...study(), marks: { ...study().marks, [key()]: marked(marks(), t, point) } });
    const colour = line()[at().move - 1]?.colour;
    const move: Move = { colour: colour ? other(colour) : firstColour(), at: point };
    if (!legal(shown(), move)) return;
    // A stone played from a move starts a variation there, steps to the move that the line already has, or goes on with the variation shown.
    const played = playAt(tree(), at(), move);
    if (played.tree !== tree()) keep({ ...study(), branches: [...played.tree.branches] });
    at.set(played.spot);
  };

  /** A step along the line shown; past its end, into the first variation that starts there. */
  const step = (by: number) => {
    const here = at();
    if (by > 0 && here.move >= end()) {
      const on = nextOf(tree(), here)[0];
      return on ? go({ line: on.id, move: here.move + 1 }) : undefined;
    }
    go({ line: here.line, move: here.move + by });
  };

  const share = async (pick: boolean) => {
    const g = game();
    if (!g) return;
    said.set(undefined);
    const picture = await stillOf(shown(), marks());
    const note = study().notes[key()];
    try {
      await shareCard({
        title: `Move ${at().move} · against ${g.opponent}`,
        ...(note ? { text: note } : {}),
        ...(picture ? { picture } : {}),
        pictureShape: "square",
        colour: "success",
        facts: [
          { name: "Board", value: `${g.size}×${g.size}` },
          { name: "Result", value: g.result },
        ],
        link: { text: "Open on OGS", url: `https://online-go.com/game/${g.id}` },
        component: "board",
        // The board takes the card from edge to edge, and the chat's width on a phone: a Moyo before `fullWidth` leaves it out.
        fullWidth: true,
        // A little taller than wide, for the bar under the board, and for the tree when the person played variations
        // (`ratioOf` of `card.ts`). A Moyo that knows no shape under a square draws a square, and the board is that much narrower.
        ratio: ratioOf(layout(tree()).rows),
        props: JSON.parse(JSON.stringify(boardProps(g.size, tree(), at(), study().marks, g.setup))) as Record<string, never>,
        // Moyo asks which chat (a Moyo before `pick` shares in the chat in use).
        ...(pick ? { pick: true } : {}),
      });
    } catch (error) {
      said.set(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <If when={game() !== undefined} else={<View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Line text="Opening the game…" under /></View>}>
      <If when={game()} else={<View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 }}><Line text="This game is not kept here" bold center /><Line text="Open it again from the list of your games." under center /></View>}>
        {(g) => (
          <Scroll style={{ flex: 1 }} contentStyle={{ padding: 16, gap: 14, maxWidth: 592, width: "100%", alignSelf: "center" }} onLayout={(e) => room.set(e.bounds.size.height)}>
            <View accessibilityLabel={`You against ${g().opponent}, ${g().rank} · ${g().result}`} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              <Chip text={`${g().colour === "b" ? "●" : "○"} You`} bold />
              <Chip text={`${g().colour === "b" ? "○" : "●"} ${g().opponent} · ${g().rank}`} />
              <View style={{ flex: 1 }} />
              <Chip text={g().result} colour={g().won ? L.c().success : L.c().danger} bold />
            </View>
            <View
              focusable
              accessibilityLabel={`The board at move ${at().move}`}
              onKeyDown={(e: { key: string }) => (e.key === "ArrowLeft" ? step(-1) : e.key === "ArrowRight" ? step(1) : undefined)}
              onLayout={(e) => {
                width = e.bounds.size.width;
              }}
              onPress={pressBoard}
              style={{ width: "100%", maxWidth: room() > 0 ? Math.max(BOARD_LEAST, room() - UNDER - treeHeight(layout(tree()).rows)) : undefined, alignSelf: "center", borderRadius: 8, boxShadow: "0px 10px 30px #00000059" }}
            >
              <GoBoard position={shown()} marks={marks()} name={`The board at move ${at().move}`} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Glass text="«" name="The first move" onPress={() => go({ line: at().line, move: 0 })} />
              <Glass text="‹" name="The move before" onPress={() => step(-1)} />
              <View style={{ flex: 1, gap: 6, paddingHorizontal: 6 }}>
                <Line text={`Move ${at().move} of ${end()}`} bold center lines={1} />
                <View
                  accessibilityLabel="Where the move shown is in the game"
                  onLayout={(e) => {
                    bar = e.bounds.size.width;
                  }}
                  onPress={(e: { position: { x: number } }) => (bar > 0 ? go({ line: at().line, move: (e.position.x / bar) * end() }) : undefined)}
                  style={{ height: 14, justifyContent: "center" }}
                >
                  <View style={{ height: 5, borderRadius: 3, backgroundColor: L.c().hairline, overflow: "hidden" }}>
                    <View style={{ height: 5, width: `${end() ? (100 * at().move) / end() : 0}%`, backgroundColor: L.c().accent }} />
                  </View>
                </View>
              </View>
              <Glass text="›" name="The move after" onPress={() => step(1)} />
              <Glass text="»" name="The last move" onPress={() => go({ line: at().line, move: end() })} />
            </View>
            <View style={{ borderRadius: 12, borderWidth: 1, borderColor: L.c().hairline, backgroundColor: L.c().well, paddingHorizontal: 6 }}>
              <TreeView tree={tree()} spot={at()} onGo={go} />
            </View>
            <If when={nextOf(tree(), at()).length > 0}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <Line text="From here:" under />
                <If when={at().move < end()}>
                  <Button small text="The line shown" onPress={() => step(1)} />
                </If>
                <Each of={nextOf(tree(), at())} key={(b) => b.id}>
                  {(b, i) => <Button small text={`Variation ${i() + 1}, ${b().moves.length / 2} ${b().moves.length === 2 ? "move" : "moves"}`} onPress={() => go({ line: b().id, move: at().move + 1 })} />}
                </Each>
              </View>
            </If>
            <View style={{ alignSelf: "center" }}>
              <Group>
                <Each of={TOOLS} key={(t) => t.tool}>
                  {(t) => <Glass bare text={t().glyph} name={t().name} lit={tool() === t().tool} onPress={() => tool.set(t().tool)} />}
                </Each>
              </Group>
            </View>
            <Input
              accessibilityLabel={`Note at move ${at().move}`}
              placeholder={`A note at move ${at().move}`}
              multiline
              value={study().notes[key()] ?? ""}
              onChange={(e) => keep({ ...study(), notes: { ...study().notes, [key()]: e.value } }, true)}
              style={[L.ui("size", "400"), { color: L.c().ink, minHeight: 56, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: L.c().edge, backgroundColor: L.c().well }]}
            />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button kind="main" grow text={chatInUse() ? `Share move ${at().move} with ${chatInUse()}` : `Share move ${at().move}…`} onPress={() => void share(false)} />
              </View>
              <Glass icon="share-2" name="Share in another chat" onPress={() => void share(true)} />
            </View>
            <If when={said()}>{(s) => <Line text={s()} under colour={L.c().warning} />}</If>
          </Scroll>
        )}
      </If>
    </If>
  );
}

start(() => <GamePane id={Number(paneProps<{ game: number }>().game)} />);
