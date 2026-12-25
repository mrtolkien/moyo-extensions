// A game in a pane of its own: who it was against and how it ended, the board at the move shown, one row of buttons (the
// arrows at its sides, the tools between them), the tree of the moves with the variations that the person played, and a
// note at a move, all kept with the game on every device of theirs (`study.ts`). A piece moves by two presses or by
// a drag, only where the rules let it, and its move starts a variation, or goes on with the one shown. The left and right
// arrows step through the moves, as on the site, up and down change the line shown, and `f` turns the board (`keys` of
// the kit). The main button shares the board at the place shown, with its tree, in the chat in use; the button beside it
// asks which chat. The card carries a still picture, and the `board` component draws it live on the devices of members
// who agreed.
import { Canvas, PanResponder, Scroll, signal, View } from "nsh";
import { Input } from "nsh/base";
import { Button, chatInUse, keys, look, paneProps, Press, shareCard, start } from "moyo/kit";
import { boardProps, ratioOf } from "./card";
import { goals, lettersOf, moveTo, other, placeOf, promotes, replay, sideOf } from "./chess";
import { Board, placeOn, squareAt, stillOf } from "./chessboard";
import { type Game, keptGame } from "./kept";
import { changeOf, type Mark, marked, type MarkTool } from "./marks";
import { BUTTON, Chip, Glass, Group, Line, Player, type Shape, sideIn, SMALL } from "./parts";
import { drawPiece } from "./pieces";
import { addressOf, SITE } from "./site";
import { emptyStudy, loadStudy, saveStudy, type Study } from "./study";
import { type Ink, INK, INKS, RING } from "./theme";
import { endOf, keyOf, layout, lineBeside, movesOf, nextOf, playAt, settle, type Spot, type Tree, treeHeight, walkTo } from "./tree";
import { TreeView } from "./treeview";

/** What a press on the board does: moves a piece, or puts a mark. */
type Tool = "play" | MarkTool;

const TOOLS: { tool: Tool; name: string; shape: Shape }[] = [
  { tool: "play", name: "Move pieces", shape: "piece" },
  { tool: "arrow", name: "Arrow", shape: "arrow" },
  { tool: RING, name: RING === "circle" ? "Circle" : "Square", shape: RING },
  { tool: "label", name: "Letter", shape: "letter" },
];

/** The pieces that a pawn may become, the usual one first. */
const BECOMES = [
  { kind: "q", name: "Queen" },
  { kind: "n", name: "Knight" },
  { kind: "r", name: "Rook" },
  { kind: "b", name: "Bishop" },
];

/**
 * What the pane shows beside the board, in points of height, but for the tree, whose height follows its rows: the players'
 * row, the row of buttons, the note and the share buttons, with their gaps. The board takes what is left of the pane's
 * height, `BOARD_LEAST` at least, so that the share buttons are in view with no scroll on a desktop's pane.
 */
const UNDER = 290;
const BOARD_LEAST = 240;
/** The row of the ways on from a move where a variation starts, with its gap: its room is kept while the game has variations, so that the board has one size at each step. */
const WAYS = 58;

/** A change of a study: made at once in the pane, and once more on the study that is kept when it is saved. */
type Change = (s: Study) => Study;
const UNKEPT = "Your last changes are not kept yet. The next one keeps them too.";
const UNREAD = "What you studied of this game is not all here yet. You can write a note once it is.";
/** How long the pane waits before it reads such a study again, in milliseconds. */
const AGAIN = 2000;

/** How far a finger or a pointer goes before it drags, in points. */
const DRAG = 4;

function GamePane(props: { id: string }) {
  const L = look();
  const game = signal<Game | null | undefined>(undefined);
  const at = signal<Spot>({ line: "", move: 0 });
  const tool = signal<Tool>("play");
  const ink = signal<Ink>(INKS[0]!);
  const flipped = signal(false);
  const study = signal<Study>(emptyStudy());
  const said = signal<string | undefined>(undefined);
  /** The square of the piece picked up, or where an arrow starts. */
  const picked = signal<number | undefined>(undefined);
  /** The piece, or the arrow's end, under the finger or the pointer. */
  const held = signal<{ from: number; x: number; y: number } | undefined>(undefined);
  /** A pawn at the last rank, whose new piece is asked. */
  const becoming = signal<{ from: number; to: number } | undefined>(undefined);
  /** The board's side, once laid out. */
  const side = signal(0);
  /** The width of the row of buttons, once laid out: the tools between the arrows take what the arrows leave. */
  const row = signal(0);
  const ARROWS = 4 * BUTTON + 2 * 6 + 2 * 6;
  /** Whether the tools have no room between the arrows: they then take a row of their own. */
  const narrow = () => row() > 0 && row() < 320;
  const toolSide = () => (row() > 0 ? sideIn(row() - (narrow() ? 0 : ARROWS), TOOLS.length + 2) : BUTTON);
  /** The pane's height, once laid out: the board is no larger than what leaves the rows under it in view. */
  const room = signal(0);

  /** Whether the study that is kept was read: until then no note is written over one that the person has not seen. */
  const read = signal(false);

  void (async () => {
    const g = await keptGame(props.id).catch(() => undefined);
    if (g) {
      const kept = await loadStudy(g.id).catch(() => undefined);
      if (kept) {
        study.set(kept);
        read.set(true);
      } else {
        said.set(UNREAD);
        setTimeout(() => void readAgain(), AGAIN);
      }
      flipped.set(g.side === "b");
      at.set({ line: "", move: g.moves.length / 2 });
    }
    game.set(g ?? null);
  })();

  let saving: ReturnType<typeof setTimeout> | undefined;
  /** The saves so far: one starts once the one before it ended, so that the last one is the one that stays. */
  let saved: Promise<void> = Promise.resolve();
  /** The changes made here that no save has kept yet. */
  let waiting: Change[] = [];
  const after = (s: Study, changes: Change[]) => changes.reduce((one, change) => change(one), s);
  /**
   * Keeps a change of the study: at once for a mark or a move, which a pane closed right after must not lose; a note once
   * typing rests. A save reads the study kept now and puts the changes made here on it, so that what another device kept
   * meanwhile stays; one that fails leaves its changes for the next.
   */
  const keep = (change: Change, typing = false) => {
    study.set(change(study()));
    waiting.push(change);
    clearTimeout(saving);
    const save = async () => {
      const now = [...waiting];
      if (now.length === 0) return;
      const next = after(await loadStudy(props.id), now);
      await saveStudy(props.id, next);
      waiting = waiting.slice(now.length);
      show(next);
      if (said() === UNKEPT) said.set(undefined);
    };
    const start = () => {
      saved = saved.then(save).catch(() => said.set(read() ? UNKEPT : UNREAD));
    };
    if (typing) saving = setTimeout(start, 400);
    else start();
  };
  /** Shows the study `s` as it is kept now, with the changes made here since. */
  const show = (s: Study) => {
    // The line shown may have another name once both devices' variations are in one tree.
    const here = letters();
    study.set(after(s, waiting));
    const { spot } = walkTo(tree(), here);
    if (keyOf(spot) !== key()) at.set(spot);
    read.set(true);
    if (said() === UNREAD) said.set(undefined);
  };
  /** Reads a study that did not read when the pane opened, until its last piece came from the other device; the changes made meanwhile are then kept with it. */
  const readAgain = async () => {
    if (read()) return;
    const kept = await loadStudy(props.id).catch(() => undefined);
    if (read()) return;
    if (!kept) return void setTimeout(() => void readAgain(), AGAIN);
    show(kept);
    if (waiting.length > 0) keep((s) => s);
  };

  const treeIn = (s: Study): Tree => ({ ...(game()?.setup ? { setup: game()!.setup! } : {}), trunk: game()?.moves ?? "", branches: s.branches ?? [] });
  const tree = () => treeIn(study());
  /** The moves of the line shown, from the board's first. */
  const line = () => movesOf(tree(), at().line);
  const shown = () => replay(game()?.setup, line(), at().move);
  const place = () => placeOf(game()?.setup, line(), at().move);
  /** The place shown inside a sentence: "the start", or the move's name. */
  const inWords = () => (at().move === 0 ? "the start" : place());
  const key = () => keyOf(at());
  /** The moves that lead to the place shown: what names it in any device's tree. */
  const letters = () => line().slice(0, at().move * 2);
  /** A change at the place that `to` leads to, in whichever study it is made: `change` gets the place's name there. */
  const changeAt =
    (to: string, change?: (s: Study, key: string) => Partial<Study>): Change =>
    (s) => {
      const { tree: grown, spot } = walkTo(treeIn(s), to);
      return { ...s, ...(grown.branches.length ? { branches: [...grown.branches] } : {}), ...change?.(s, keyOf(spot)) };
    };
  const marks = (): Mark[] => study().marks[key()] ?? [];
  const end = () => endOf(tree(), at().line);
  const rest = () => {
    picked.set(undefined);
    held.set(undefined);
    becoming.set(undefined);
  };
  const go = (spot: Spot) => {
    rest();
    at.set(settle(tree(), spot));
  };

  /** Whether a piece of the side to move stands on `square`. */
  const own = (square: number) => {
    const piece = shown().board[square];
    return !!piece && sideOf(piece) === shown().turn;
  };
  /** A move from a place starts a variation there, steps to the move that the line already has, or goes on with the variation shown. */
  const move = (from: number, to: number, promo?: string) => {
    const m = moveTo(shown(), from, to, promo);
    if (!m) return rest();
    if (promotes(shown(), m.from, m.to) && !promo) {
      rest();
      return becoming.set({ from, to });
    }
    const played = playAt(tree(), at(), lettersOf(m));
    if (played.tree.branches.length !== tree().branches.length || movesOf(played.tree, played.spot.line) !== movesOf(tree(), played.spot.line)) keep(changeAt(letters() + lettersOf(m)));
    go(played.spot);
  };
  const mark = (with_: MarkTool, from: number, to?: number) => {
    const change = changeOf(marks(), marked(marks(), with_, from, ink(), to));
    keep(changeAt(letters(), (s, place) => ({ marks: { ...s.marks, [place]: change(s.marks[place] ?? []) } })));
    picked.set(undefined);
  };
  const pressSquare = (square: number) => {
    const t = tool();
    const from = picked();
    if (t === "circle" || t === "square" || t === "label") return mark(t, square);
    if (from === square) return picked.set(undefined);
    if (t === "arrow") return from === undefined ? picked.set(square) : mark("arrow", from, square);
    if (from !== undefined && goals(shown(), from).includes(square)) return move(from, square);
    picked.set(own(square) ? square : undefined);
  };

  /** Where the finger or the pointer went down: on the board, and on the page. */
  let down = { x: 0, y: 0, pageX: 0, pageY: 0 };
  /** Where it is now on the board. A gesture's own `dx` starts again once the board takes it, and would leave out the way before. */
  const now = (e: { nativeEvent: { pageX: number; pageY: number } }) => ({ x: down.x + e.nativeEvent.pageX - down.pageX, y: down.y + e.nativeEvent.pageY - down.pageY });
  const drag = PanResponder.create({
    onStartShouldSetPanResponder: (e) => {
      const { locationX: x, locationY: y, pageX, pageY } = e.nativeEvent;
      down = { x, y, pageX, pageY };
      return false;
    },
    // A drag that starts on a piece that may move, or with the arrow, is the board's; any other one scrolls the pane.
    onMoveShouldSetPanResponder: (_, g) => {
      if (Math.hypot(g.dx, g.dy) < DRAG || becoming()) return false;
      const from = squareAt(down.x, down.y, side(), flipped());
      return from !== undefined && (tool() === "arrow" || (tool() === "play" && own(from)));
    },
    onPanResponderGrant: (e) => {
      const from = squareAt(down.x, down.y, side(), flipped())!;
      picked.set(from);
      held.set({ from, ...now(e) });
    },
    onPanResponderMove: (e) => {
      const h = held();
      if (h) held.set({ from: h.from, ...now(e) });
    },
    onPanResponderRelease: () => {
      const h = held();
      held.set(undefined);
      const to = h && squareAt(h.x, h.y, side(), flipped());
      if (!h || to === undefined || to === h.from) return picked.set(undefined);
      if (tool() === "arrow") return mark("arrow", h.from, to);
      move(h.from, to);
    },
    onPanResponderTerminate: rest,
  });

  /** The marks drawn: the ones kept, and the arrow that the person draws now. */
  const drawnMarks = (): Mark[] => {
    const h = held();
    const to = h && tool() === "arrow" ? squareAt(h.x, h.y, side(), flipped()) : undefined;
    return h && to !== undefined && to !== h.from ? [...marks(), { at: h.from, to, kind: "arrow", ink: ink() }] : marks();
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
    const picture = await stillOf(shown(), { marks: marks(), flipped: flipped() });
    const note = study().notes[key()];
    try {
      await shareCard({
        title: `${place()} · against ${g.opponent}`,
        ...(note ? { text: note } : {}),
        ...(picture ? { picture } : {}),
        pictureShape: "square",
        colour: "success",
        facts: [
          { name: "Clock", value: g.clock },
          ...(g.rules ? [{ name: "Rules", value: g.rules }] : []),
          { name: "Result", value: g.result },
          ...(g.opening ? [{ name: "Opening", value: g.opening }] : []),
        ],
        link: { text: `Open on ${SITE.name}`, url: addressOf(g.id) },
        component: "board",
        fullWidth: true,
        // A little taller than wide, for the bar under the board, and for the tree when the person played variations.
        ratio: ratioOf(layout(tree()).rows),
        props: JSON.parse(JSON.stringify(boardProps(tree(), at(), study().marks, flipped()))) as Record<string, never>,
        // Moyo asks which chat.
        ...(pick ? { pick: true } : {}),
      });
    } catch (error) {
      said.set(error instanceof Error ? error.message : String(error));
    }
  };

  const act = (word: string, label: string, run: () => void) => ({ word, label, run });
  const to = (n: number) => go({ line: at().line, move: n });
  const beside = (by: 1 | -1) => go(lineBeside(tree(), at(), by) ?? at());
  const varied = () => tree().branches.length > 0;
  const turn = () => {
    rest();
    flipped.set(!flipped());
  };
  keys(() =>
    game()
      ? {
          left: act("move", "The move before", () => step(-1)),
          right: act("move", "The move after", () => step(1)),
          up: varied() ? act("branch", "The branch above", () => beside(-1)) : undefined,
          down: varied() ? act("branch", "The branch below", () => beside(1)) : undefined,
          enter: act("share", "Share the board at this move", () => void share(false)),
          f: act("turn", "Turn the board", turn),
          pageup: act("ten moves", "Ten moves back", () => to(at().move - 20)),
          pagedown: act("ten moves", "Ten moves on", () => to(at().move + 20)),
          home: act("ends", "The start", () => to(0)),
          end: act("ends", "The last move", () => to(end())),
        }
      : {},
  );

  /** What a press on the board does, the marks' colour, and the board's side. */
  const tools = () => (
    <Group>
      <Each of={TOOLS} key={(t) => t.tool}>
        {(t) => (
          <Glass
            bare
            wide={toolSide()}
            shape={t().shape}
            name={t().name}
            lit={tool() === t().tool}
            onPress={() => {
              rest();
              tool.set(t().tool);
            }}
          />
        )}
      </Each>
      <Glass bare wide={toolSide()} shape="ink" tint={INK[ink()]} name={`Marks in ${ink()}`} onPress={() => ink.set(INKS[(INKS.indexOf(ink()) + 1) % INKS.length]!)} />
      <Glass bare wide={toolSide()} icon="arrow-up-down" name="Turn the board" onPress={turn} />
    </Group>
  );

  return (
    <If when={game() !== undefined} else={<View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Line text="Opening the game…" under /></View>}>
      <If when={game()} else={<View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 }}><Line text="This game is not kept here" bold center /><Line text="Open it again from the list of your games." under center /></View>}>
        {(g) => (
          <Scroll style={{ flex: 1 }} contentStyle={{ padding: 16, gap: 14, maxWidth: 592, width: "100%", alignSelf: "center" }} onLayout={(e) => room.set(e.bounds.size.height)}>
            <View accessibilityLabel={`You against ${g().opponent}${g().rating ? `, ${g().rating}` : ""} · ${g().result}`} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              <Chip>
                <Player side={other(g().side)} name={g().opponent} rating={g().rating} under />
              </Chip>
              <View style={{ flexGrow: 1 }} />
              <Chip whole text={g().result} colour={g().outcome === "won" ? L.c().success : g().outcome === "lost" ? L.c().danger : undefined} bold />
            </View>
            <View
              style={{ width: "100%", maxWidth: room() > 0 ? Math.max(BOARD_LEAST, room() - UNDER - (varied() ? WAYS : 0) - treeHeight(layout(tree()).rows)) : undefined, alignSelf: "center", borderRadius: 8, boxShadow: "0px 10px 30px #00000059" }}
            >
              <View
                accessibilityLabel={`The board at ${inWords()}, in play`}
                onLayout={(e) => side.set(e.bounds.size.width)}
                onPress={(e: { position: { x: number; y: number } }) => {
                  const square = side() > 0 ? squareAt(e.position.x, e.position.y, side(), flipped()) : undefined;
                  if (square !== undefined) pressSquare(square);
                }}
                {...drag.panHandlers}
              >
                <Board
                  position={shown()}
                  marks={drawnMarks()}
                  flipped={flipped()}
                  picked={picked()}
                  goals={tool() === "play" && picked() !== undefined ? goals(shown(), picked()!) : []}
                  held={tool() === "play" ? held() : undefined}
                  name={`The board at ${inWords()}`}
                />
              </View>
              <If when={becoming()}>{(b) => <Becomes to={b().to} white={shown().turn === "w"} flipped={flipped()} side={side()} onPick={(kind) => move(b().from, b().to, kind)} onLeave={rest} />}</If>
            </View>
            {/* One row of buttons under the board: the arrows at its sides, the tools between them, or under them in a narrow pane. */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }} onLayout={(e) => row.set(e.bounds.size.width)}>
              <View style={{ flexDirection: "row", gap: 6 }}>
                <Glass text="«" name="The start" onPress={() => to(0)} />
                <Glass text="‹" name="The move before" onPress={() => step(-1)} />
              </View>
              <If when={!narrow()}>{tools()}</If>
              <View style={{ flexDirection: "row", gap: 6 }}>
                <Glass text="›" name="The move after" onPress={() => step(1)} />
                <Glass text="»" name="The last move" onPress={() => to(end())} />
              </View>
            </View>
            <If when={narrow()}>{tools()}</If>
            <View style={{ borderRadius: 12, borderWidth: 1, borderColor: L.c().hairline, backgroundColor: L.c().well, paddingHorizontal: 6 }}>
              <TreeView tree={tree()} spot={at()} onGo={go} />
            </View>
            <If when={nextOf(tree(), at()).length > 0}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <Line text="From here:" under />
                <If when={at().move < end()}>
                  <Button {...SMALL} text={placeOf(game()?.setup, line(), at().move + 1)} onPress={() => step(1)} />
                </If>
                <Each of={nextOf(tree(), at())} key={(b) => b.id}>
                  {(b) => <Button {...SMALL} name={`The variation ${placeOf(game()?.setup, movesOf(tree(), b().id), at().move + 1)}`} text={placeOf(game()?.setup, movesOf(tree(), b().id), at().move + 1)} onPress={() => go({ line: b().id, move: at().move + 1 })} />}
                </Each>
              </View>
            </If>
            <Input
              accessibilityLabel={`Note at ${inWords()}`}
              placeholder={`A note at ${inWords()}`}
              multiline
              readonly={!read()}
              value={study().notes[key()] ?? ""}
              onChange={(e) => {
                const now = e.value;
                keep(changeAt(letters(), (s, place) => ({ notes: { ...s.notes, [place]: now } })), true);
              }}
              style={[L.ui("size", "400"), { color: L.c().ink, minHeight: 56, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: L.c().edge, backgroundColor: L.c().well }]}
            />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button kind="main" grow text={chatInUse() ? `Share ${inWords()} with ${chatInUse()}` : `Share ${inWords()}…`} onPress={() => void share(false)} />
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

/** The four pieces that a pawn may become, over the board from the square that it reached, as both sites ask it. A press beside them takes the move back. */
function Becomes(props: { to: number; white: boolean; flipped: boolean; side: number; onPick: (kind: string) => void; onLeave: () => void }) {
  const s = () => props.side / 8;
  const spot = () => placeOn(props.to, props.flipped);
  return (
    <View style={{ position: "absolute", top: 0, left: 0, width: props.side, height: props.side, borderRadius: 8, backgroundColor: "#00000070" }} accessibilityLabel="Leave the pawn where it was" onPress={() => props.onLeave()}>
      <Each of={BECOMES} key={(b) => b.kind}>
        {(b, i) => (
          <View style={{ position: "absolute", left: spot().column * s(), top: (spot().row === 0 ? i() : 7 - i()) * s() }}>
            <Press name={b().name} small onPress={() => props.onPick(b().kind)} style={{ width: s(), height: s(), borderRadius: s() / 2, backgroundColor: "#d9d6cf" }} hoverStyle={{ backgroundColor: "#f0a35e" }}>
              <Canvas style={{ width: s(), height: s() }} draw={(cx, { width }) => drawPiece(cx, props.white ? b().kind.toUpperCase() : b().kind, width * 0.05, width * 0.05, width * 0.9)} />
            </Press>
          </View>
        )}
      </Each>
    </View>
  );
}

start(() => <GamePane id={String(paneProps<{ game: string }>().game)} />);
