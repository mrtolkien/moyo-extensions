// A game of OGS in a pane of its own: who played and how it ended, the board at a move, a bar to go through the moves, the marks of OGS's own tools, a branch of the
// person's own from a move, and a note at a move, all kept with the game on every device of theirs (`study.ts`). The left and
// right arrows step through the moves, as on OGS. The main button shares the board at the move shown in the chat in use: a
// card with a still picture, which OGS's `board` component draws live on the devices of members who agreed.
import { Scroll, signal, View } from "nsh";
import { Input } from "nsh/base";
import { chatInUse, paneProps, shareCard, start } from "moyo/kit";
import { Btn, Chip, colours, Empty, Line, SIZE } from "./parts";
import { fetchMoves, type Game, keepMoves, keptGame } from "./api";
import type { BoardProps } from "./board";
import { type At, legal, letters, lettersOf, type Mark, type Move, movesOfLetters, other, replay, type Setup, type Stone } from "./go";
import { GoBoard, stillOf } from "./goban";
import { emptyStudy, loadStudy, saveStudy, type Study } from "./study";

/** What a press on the board puts: a stone of the person's branch, or a mark. */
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
 * What the pane shows beside the board, in points of height: the players' row, the bar, the tools, the note and the share
 * button, with their gaps. The board takes what is left of the pane's height, `BOARD_LEAST` at least, so that the share
 * button is in view with no scroll on a desktop's pane.
 */
const UNDER = 300;
const BOARD_LEAST = 240;

/** What a card's props carry of a game's moves: up to the move shown and 40 past it, as letters (2 bytes a move). */
const PAST = 40;

/**
 * The props of the board at `move` of `moves`, with `marks`, the first move's colour and a handicap's stones: what OGS's
 * component draws, well under a card's 8 KB.
 */
export function boardProps(size: number, moves: readonly Move[], move: number, marks: readonly Mark[], first: Stone = "b", setup?: Setup): BoardProps {
  return {
    size,
    moves: lettersOf(moves.slice(0, move + PAST)),
    move,
    ...(marks.length ? { marks: [...marks] } : {}),
    ...(first === "w" ? { first } : {}),
    ...(setup ? { setup } : {}),
  };
}

function GamePane(props: { id: number }) {
  const c = colours();
  const game = signal<Game | null | undefined>(undefined);
  const moves = signal<Move[]>([]);
  const at = signal(0);
  const tool = signal<Tool>("play");
  const study = signal<Study>(emptyStudy());
  /** Showing the person's branch rather than the game. */
  const onBranch = signal(false);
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
    at.set(all.length);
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

  /** The moves of what shows: the game's, or the game's to the branch's point then the branch's own. */
  const line = (): Move[] => {
    const b = study().branch;
    if (!onBranch() || !b) return moves();
    const before = moves()[b.at - 1]?.colour;
    return [...moves().slice(0, b.at), ...movesOfLetters(b.moves, before ? other(before) : firstColour())];
  };
  /** Who plays the game's first move: White after a handicap. */
  const firstColour = (): Stone => game()?.first ?? "b";
  const shown = () => replay(game()?.size ?? 9, line(), at(), game()?.setup);
  const key = () => (onBranch() ? `b${at()}` : String(at()));
  const marks = (): Mark[] => study().marks[key()] ?? [];

  const pressBoard = (e: { position: { x: number; y: number } }) => {
    const size = game()?.size ?? 9;
    if (width <= 0) return;
    const pad = width / (size + 1);
    const step = (width - pad * 2) / (size - 1);
    const point = { x: Math.round((e.position.x - pad) / step), y: Math.round((e.position.y - pad) / step) };
    if (point.x < 0 || point.y < 0 || point.x >= size || point.y >= size) return;
    const t = tool();
    if (t !== "play") return keep({ ...study(), marks: { ...study().marks, [key()]: marked(marks(), t, point) } });
    const colour = line()[at() - 1]?.colour;
    const move: Move = { colour: colour ? other(colour) : firstColour(), at: point };
    if (!legal(shown(), move)) return;
    // A stone played from a move of the game starts the person's branch there; on the branch, it goes on.
    const b = onBranch() && study().branch ? study().branch! : { at: at(), moves: "" };
    const before = b.moves.slice(0, (at() - b.at) * 2);
    keep({ ...study(), branch: { at: b.at, moves: before + letters(move) } });
    onBranch.set(true);
    at.set(at() + 1);
  };

  const go = (to: number) => at.set(Math.max(0, Math.min(line().length, Math.round(to))));
  const step = (by: number) => go(at() + by);

  const share = async () => {
    const g = game();
    if (!g) return;
    said.set(undefined);
    const picture = await stillOf(shown(), marks());
    const note = study().notes[key()];
    try {
      await shareCard({
        title: `Move ${at()} · against ${g.opponent}`,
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
        // A little taller than wide, for the row of arrows under the board (`ARROWS` of `board.tsx`): the board itself then keeps the
        // whole width. A Moyo that knows no shape under a square draws a square, and the board is that row narrower.
        ratio: 0.9,
        props: JSON.parse(JSON.stringify(boardProps(g.size, line(), at(), marks(), firstColour(), g.setup))) as Record<string, never>,
      });
    } catch (error) {
      said.set(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <If when={game() !== undefined} else={<Empty title="Opening the game…" line="" />}>
      <If when={game()} else={<Empty title="This game is not kept here" line="Open it again from the list of your games." />}>
        {(g) => (
          <Scroll style={{ flex: 1 }} contentStyle={{ padding: 16, gap: 14, maxWidth: 592, width: "100%", alignSelf: "center" }} onLayout={(e) => room.set(e.bounds.size.height)}>
            <View accessibilityLabel={`You against ${g().opponent}, ${g().rank} · ${g().result}`} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              <Chip text={`${g().colour === "b" ? "●" : "○"} You`} bold />
              <Chip text={`${g().colour === "b" ? "○" : "●"} ${g().opponent} · ${g().rank}`} />
              <View style={{ flex: 1 }} />
              <Chip text={g().result} colour={g().won ? c.green : c.red} bold />
            </View>
            <View
              focusable
              accessibilityLabel={`The board at move ${at()}`}
              onKeyDown={(e: { key: string }) => (e.key === "ArrowLeft" ? step(-1) : e.key === "ArrowRight" ? step(1) : undefined)}
              onLayout={(e) => {
                width = e.bounds.size.width;
              }}
              onPress={pressBoard}
              style={{ width: "100%", maxWidth: room() > 0 ? Math.max(BOARD_LEAST, room() - UNDER) : undefined, alignSelf: "center", borderRadius: 8, boxShadow: "0px 10px 30px #00000059" }}
            >
              <GoBoard position={shown()} marks={marks()} name={`The board at move ${at()}`} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Btn text="«" name="The first move" onPress={() => go(0)} />
              <Btn text="‹" name="The move before" onPress={() => step(-1)} />
              <View style={{ flex: 1, gap: 6, paddingHorizontal: 4 }}>
                <Line text={`Move ${at()} of ${line().length}`} under center />
                <View
                  accessibilityLabel="Where the move shown is in the game"
                  onLayout={(e) => {
                    bar = e.bounds.size.width;
                  }}
                  onPress={(e: { position: { x: number } }) => (bar > 0 ? go((e.position.x / bar) * line().length) : undefined)}
                  style={{ height: 14, justifyContent: "center" }}
                >
                  <View style={{ height: 4, borderRadius: 2, backgroundColor: c.fill, overflow: "hidden" }}>
                    <View style={{ height: 4, width: `${line().length ? (100 * at()) / line().length : 0}%`, backgroundColor: c.green }} />
                  </View>
                </View>
              </View>
              <Btn text="›" name="The move after" onPress={() => step(1)} />
              <Btn text="»" name="The last move" onPress={() => go(line().length)} />
            </View>
            <View style={{ flexDirection: "row", alignSelf: "center", gap: 2, padding: 3, borderRadius: 11, backgroundColor: c.fill }}>
              <Each of={TOOLS} key={(t) => t.tool}>
                {(t) => <Btn bare text={t().glyph} name={t().name} lit={tool() === t().tool} onPress={() => tool.set(t().tool)} />}
              </Each>
            </View>
            <If when={study().branch}>
              {(b) => (
                <View style={{ gap: 6 }}>
                  <Line text={`Branches at move ${b().at}`} under />
                  <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                    <Btn text="The game" lit={!onBranch()} onPress={() => (onBranch.set(false), at.set(Math.min(at(), moves().length)))} />
                    <Btn
                      text={`Your branch, ${b().moves.length / 2} moves`}
                      lit={onBranch()}
                      onPress={() => (onBranch.set(true), at.set(Math.min(at(), line().length)))}
                    />
                  </View>
                </View>
              )}
            </If>
            <Input
              accessibilityLabel={`Note at move ${at()}`}
              placeholder={`A note at move ${at()}`}
              multiline
              value={study().notes[key()] ?? ""}
              onChange={(e) => keep({ ...study(), notes: { ...study().notes, [key()]: e.value } }, true)}
              style={{ fontSize: SIZE.text, color: c.ink, minHeight: 56, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: c.line }}
            />
            <Btn main text={chatInUse() ? `Share move ${at()} with ${chatInUse()}` : `Share move ${at()}…`} onPress={() => void share()} />
            <If when={said()}>{(s) => <Line text={s()} under colour={c.warn} />}</If>
          </Scroll>
        )}
      </If>
    </If>
  );
}

start(() => <GamePane id={Number(paneProps<{ game: number }>().game)} />);
