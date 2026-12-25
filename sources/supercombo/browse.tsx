// The way to a move, in the pane and in the plus menu's sheet alike: a game, a character, then its moves with a search. What was kept shows at
// once; the wiki's newest numbers then take its place. A fetch that fails keeps what is drawn and says so.
import { effect, fontScale, Image, type JSX, List, type ListRef, signal, Text, untracked, Video, View } from "nsh";
import { alpha, Button, chatInUse, Fresh, type Freshness, HOVER, Icon, look, onRefresh, openLink, PaneEmpty, PaneFailed, PaneWaiting, Press, SearchBox } from "moyo/kit";
import { type Data, fetchBytes, fetchData, fetchFaces, fetchFighters, fetchShown, HOST, keepData, keepFaces, keepFighters, keepLast, keptData, keptFaces, keptFighters, keptLast, type Last, markOfData, MOST_RECENT, type Shown, Unreached, withRecent } from "./api";
import { type Face, type Faces, initials, placed, shapeOf } from "./faces";
import { type Fighter, type Game, gameOf, GAMES } from "./games";
import { sheetOf } from "./gif";
import { logoOf } from "./logos";
import { type Move, NUMBERS, type NumberName, numbersButtons, titleOf } from "./moves";
import { DrawnInput, drawable, Facts, factsOf, fitted, FrameBar, LogoPlate, Notes, Numbers, valueColour, widthOf, words } from "./parts";
import { findMoves, findNames } from "./search";
import { shareMove } from "./share";

/** What a line of the list is. */
type Row = { key: string } & ({ is: "section"; title: string } | { is: "move"; move: Move });

/** A key for each move by what it is, never by its place: a move that the wiki adds above an open one leaves that one open. */
function keysFor(moves: Move[]): Map<Move, string> {
  const times = new Map<string, number>();
  return new Map(
    moves.map((m) => {
      const key = [m.section, m.input, m.name, m.version ?? ""].join("|");
      const n = (times.get(key) ?? 0) + 1;
      times.set(key, n);
      return [m, n > 1 ? `${key}|${n}` : key];
    }),
  );
}

/** The columns that a character's moves fill, for a pane `width` points wide. Hit and block come first where the game has them. */
export function columnsOf(moves: Move[], width: number): NumberName[] {
  const filled = (name: NumberName) => moves.some((m) => m[name] !== undefined);
  const wide: NumberName[] = ["startup", "active", "recovery", "hit", "block", "advantage", "damage"];
  const narrow: NumberName[] = ["startup", "hit", "block", "advantage", "damage", "active"];
  const most = width >= 680 ? 6 : width >= 600 ? 5 : width >= 320 ? 3 : 2;
  const taken = (most > 3 ? wide : narrow).filter(filled).slice(0, most);
  return wide.filter((name) => taken.includes(name));
}

/** The short names over the columns. */
const HEADS: Record<NumberName, string> = { ...(Object.fromEntries(NUMBERS) as Record<NumberName, string>), hit: "Hit", block: "Block", advantage: "Adv." };
/** A column's width: a wide pane has the room for "Recovery" in full. */
const columnWidth = (columns: number) => (columns > 3 ? 78 : 66);

/** A value for its narrow column: what stands in brackets goes on a line of its own, never cut in the middle of a number. */
export function inColumn(value: string): string {
  if (value.length <= 6) return value;
  // `14 ground, 10 air`: the words would be cut, and the open move has them.
  const first = /^([+-]?\d+)\b[^\n]*[a-z]{3}/i.exec(value);
  if (first && value.length > 8) return `${first[1]} …`;
  const apart = value.replace(/\s*([([])/, "\n$1").replace(/ \/ /, "\n");
  if (apart !== value || value.length <= 8) return apart;
  // `5/7/9/11`: the break stands after the slash that is nearest to the middle.
  const slashes = [...value.matchAll(/\//g)].map((m) => m.index + 1).sort((a, b) => Math.abs(a - value.length / 2) - Math.abs(b - value.length / 2));
  return slashes[0] ? `${value.slice(0, slashes[0])}\n${value.slice(slashes[0])}` : value;
}

const ago = (at: number, now: number): string => {
  const minutes = Math.round((now - at) / 60_000);
  return minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.round(minutes / 60)} h ago` : ((days) => `${days} ${days === 1 ? "day" : "days"} ago`)(Math.round(minutes / 1440));
};

/** The first picture of a logo that turns, as a `data:` address. */
const stills = new Map<string, Promise<string>>();
const stillOf = (url: string): Promise<string> => {
  const had = stills.get(url);
  if (had) return had;
  const made = fetchBytes(url).then(async (bytes) => {
    const still = (await sheetOf(bytes, 200 * 1024, 1))?.still;
    if (!still) throw new Error("No picture.");
    let text = "";
    for (let i = 0; i < still.length; i += 4096) text += String.fromCharCode(...still.subarray(i, i + 4096));
    return `data:image/png;base64,${btoa(text)}`;
  });
  stills.set(url, made);
  made.catch(() => stills.delete(url));
  return made;
};

/** A game's logo in a box of `room`; its short name in a game without one, or when the picture does not come. */
function GameLogo(props: { game: Game; room: { width: number; height: number } }) {
  const L = look();
  const logo = logoOf(props.game);
  const src = signal(logo && !logo.moving ? logo.url : "");
  const lost = signal(!logo);
  const name = () => props.game.short ?? props.game.name;
  // It fits in the box, whatever the size of the person's text: on two lines where one is too short, and drawn smaller when it must.
  const fitting = () => {
    const style = words(L, "600");
    const room = props.room.width - 10;
    if (widthOf(name(), style) <= room) return { text: name(), style: {} };
    const size = Number(style.fontSize ?? 16);
    const spaces = [...name().matchAll(/ /g)].map((m) => [name().slice(0, m.index), name().slice(m.index + 1)]);
    const longest = (lines: string[]) => Math.max(...lines.map((line) => widthOf(line, style)));
    const lines = spaces.sort((x, y) => longest(x) - longest(y))[0] ?? [name()];
    const most = Math.min(size, (size * room) / longest(lines), (props.room.height - 6) / (lines.length * 1.15 * fontScale()));
    return { text: lines.join("\n"), style: { fontSize: most, lineHeight: most * 1.15 } };
  };
  if (logo?.moving) stillOf(logo.url).then((url) => src.set(url), () => lost.set(true));
  return (
    <If
      when={lost() ? undefined : logo}
      else={
        <View style={{ width: props.room.width, height: props.room.height, alignItems: "center", justifyContent: "center", borderRadius: 6, backgroundColor: alpha(L.c().ink, 0.08) }}>
          <Text style={[words(L, "600"), fitting().style, { color: L.c().ink, textAlign: "center", numberOfLines: 2 }]}>{fitting().text}</Text>
        </View>
      }
    >
      {(l) => (
        <If when={src()} else={<View style={{ width: props.room.width, height: props.room.height, borderRadius: 6, backgroundColor: "#17181d" }} />}>
          {(url) => <LogoPlate src={url()} logo={l()} room={props.room} fill onError={() => lost.set(true)} />}
        </If>
      )}
    </If>
  );
}

/** A character's portrait in its box; the first letters of the name when the wiki has none. Nothing is drawn while the answer is awaited: `face` is then `undefined`. */
function Portrait(props: { name: string; face: Face | null | undefined; width: number; height: number; caption?: number; times?: number }) {
  const L = look();
  // Which picture did not come, and at which fetch: another one, or the same after "Fetch again", is asked for anew.
  const broken = signal("");
  const asked = () => (props.face ? `${props.times ?? 0} ${props.face.file}` : "");
  const lost = () => broken() !== "" && broken() === asked();
  const at = (f: Face) => placed(f, props, props.caption);
  return (
    <View accessibilityElementsHidden style={{ width: props.width, height: props.height, alignItems: "center", justifyContent: "center", borderRadius: 6, overflow: "hidden", backgroundColor: alpha(L.c().ink, 0.08) }}>
      <If when={lost() ? undefined : props.face} else={<If when={lost() || props.face === null}>{() => <Text style={[words(L, "600"), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{initials(props.name)}</Text>}</If>}>
        {(f) => <Image src={`https://${HOST}/images/${f().file}`} onError={() => broken.set(untracked(asked))} style={{ position: "absolute", left: at(f()).left, top: at(f()).top, width: at(f()).width, height: at(f()).height, objectFit: "fill" }} />}
      </If>
    </View>
  );
}

/** The points between two of the recent ones, and those that the ring around one takes. */
const APART = 4;
const RING = 6;
/** The least width of the button that opens the full list, and the one that it needs for its words. */
const MORE = () => 20 + Math.ceil(20 * fontScale());
const MORE_WORDS = () => 26 + Math.ceil(150 * fontScale());

/** The ones picked last, side by side, the one in use first with a ring around it; and at the right the arrow to all of them, with its words where they fit. */
function Recents<T>(props: { what: string; all: string; now: string; items: T[]; keyOf: (one: T) => string; nameOf: (one: T) => string; cell: number; height: number; width: number; open: boolean; onPick: (one: T) => void; onAll: () => void; children: (one: () => T) => JSX.Element }) {
  const L = look();
  const inUse = () => ((one) => (one === undefined ? "…" : props.nameOf(one)))(props.items.find((one) => props.keyOf(one) === props.now));
  // As many as leave the arrow its room: the one in use is the first.
  const shown = () => props.items.slice(0, Math.max(1, Math.floor((props.width - MORE() - APART) / (props.cell + RING + APART))));
  const left = () => props.width - APART - shown().length * (props.cell + RING + APART);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: APART, minHeight: props.height + RING }}>
      <Each of={shown()} key={(one) => props.keyOf(one)}>
        {(one) => {
          const on = () => props.keyOf(one()) === props.now;
          const name = () => props.nameOf(one());
          return (
            <Press name={on() ? `${name()}, open now` : name()} onPress={() => props.onPick(one())} style={{ borderRadius: 9, borderWidth: 2, padding: 1, borderColor: on() ? L.c().accent : "transparent" }} hoverStyle={{ borderColor: on() ? L.c().accent : alpha(L.c().ink, 0.3) }}>
              {props.children(one)}
            </Press>
          );
        }}
      </Each>
      <View style={{ flex: 1 }} />
      <Press
        name={`${props.what}: ${inUse()}`}
        expanded={props.open}
        onPress={props.onAll}
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minWidth: MORE(), height: props.height, paddingHorizontal: 10, borderRadius: 8, backgroundColor: props.open ? alpha(L.c().accent, 0.14) : alpha(L.c().ink, 0.06) }}
        hoverStyle={{ backgroundColor: alpha(L.c().ink, 0.12) }}
      >
        <If when={left() >= MORE_WORDS()}>{() => <Text style={[words(L, "600"), { color: L.c().ink, numberOfLines: 1 }]}>{props.all}</Text>}</If>
        <Icon name={props.open ? "chevron-up" : "chevron-down"} size={18} colour={props.open ? L.c().accent : L.c().ink} />
      </Press>
    </View>
  );
}

/** A row to press: a game with its logo, or a character with its portrait. */
function Choose(props: { name: string; game?: Game; face?: Face | null; shape?: number; caption?: number; times?: number; on: boolean; onPress: () => void }) {
  const L = look();
  return (
    <Press
      name={props.name}
      onPress={props.onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46, paddingHorizontal: 10, borderRadius: 8, backgroundColor: props.on ? alpha(L.c().accent, 0.14) : undefined }}
      hoverStyle={{ backgroundColor: alpha(L.c().ink, HOVER) }}
    >
      <Each of={props.game ? [props.game] : []} key={(g) => g.id}>
        {(g) => <If when={logoOf(g())} else={<View style={{ width: 84 }} />}>{() => <GameLogo game={g()} room={{ width: 84, height: 38 }} />}</If>}
      </Each>
      {/* The list gives a row that left the screen to another character: its portrait is made anew. */}
      <Each of={props.game ? [] : [props.name]} key={(n) => n}>
        {(n) => <Portrait name={n()} face={props.face} width={Math.round(40 * (props.shape ?? 1))} height={40} caption={props.caption} times={props.times} />}
      </Each>
      <Text style={[words(L, props.on ? "700" : "500"), { color: props.on ? L.c().accent : L.c().ink, flex: 1, minWidth: 0 }]}>{props.name}</Text>
      <If when={props.on}>{() => <Icon name="check" size={16} colour={L.c().accent} />}</If>
    </Press>
  );
}

/** The pictures of a move, side by side, and its video behind a play button: nothing of the video loads before the press. */
function Media(props: { move: Move; width: number; times: number }) {
  const L = look();
  const shown = signal<Shown[] | undefined>(undefined);
  const playing = signal(false);
  const broken = signal(false);
  const lost = signal<string[]>([]);
  const names = [...(props.move.pictures ?? []), ...(props.move.boxes ?? [])];
  const failed = signal(false);
  const all = signal(false);
  const ask = () => {
    lost.set([]);
    failed.set(false);
    fetchShown(names).then((s) => shown.set(s), () => failed.set(true));
  };
  if (names.length > 0) ask();
  // "Fetch again" asks once more for the pictures that did not come.
  let times = props.times;
  effect(() => {
    if (props.times === times) return;
    times = props.times;
    if (untracked(failed) || untracked(lost).length > 0) untracked(ask);
  });
  const files = () => (shown() ?? []).filter((s) => s.is !== "video" && !lost().includes(s.file));
  // The first of each kind, so that many pictures never hide that a move has hitboxes.
  const first = () => {
    const isBox = (s: Shown) => boxes.has(s.file.toLowerCase());
    return [...files().filter((s) => !isBox(s)).slice(0, 2), ...files().filter(isBox).slice(0, 2)];
  };
  const pictures = () => (all() || files().length <= 4 ? files() : first());
  const video = () => (shown() ?? []).find((s) => s.is === "video");
  // One point less than the exact share: a rounded width would push the last picture of a line to the next one.
  const across = () => Math.min(pictures().length, props.width >= 560 ? 3 : 2) || 1;
  const room = () => ({ width: Math.min(260, Math.floor((props.width - 8 * (across() - 1)) / across()) - 1), height: 220 });
  const boxes = new Set((props.move.boxes ?? []).map((n) => n.replace(/_/g, " ").toLowerCase()));
  return (
    <If when={names.length > 0}>
      {() => (
        <If when={shown()} else={<If when={!failed()} else={<View style={{ gap: 8, alignItems: "flex-start" }}><Text style={[words(L), { color: L.c().inkQuiet }]}>The pictures did not come.</Text><Button text="Try again" kind="quiet" onPress={ask} /></View>}>{() => <View style={{ height: 160, alignItems: "center", justifyContent: "center" }}><Text style={[words(L), { color: L.c().inkFaint }]}>Loading the pictures…</Text></View>}</If>}>
          {() => (
            <View style={{ gap: 8 }}>
              <If when={pictures().length > 0}>
                {() => (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 8 }}>
                    <Each of={pictures()} key={(p) => p.file}>
                      {(p) => {
                        const size = () => fitted(p().width ?? 300, p().height ?? 300, room());
                        const name = boxes.has(p().file.toLowerCase()) ? `${titleOf(props.move)}, its hitboxes` : titleOf(props.move);
                        return (
                          <View style={{ borderRadius: 8, overflow: "hidden", backgroundColor: alpha(L.c().ink, 0.05) }}>
                            <Image src={p().url} onError={() => lost.set([...lost(), p().file])} accessibilityLabel={name} style={{ width: size().width, height: size().height, objectFit: "contain" }} />
                          </View>
                        );
                      }}
                    </Each>
                  </View>
                )}
              </If>
              <If when={!all() && files().length > pictures().length}>{() => <Button text={`Show all ${files().length} pictures`} kind="quiet" onPress={() => all.set(true)} />}</If>
              <If when={video()}>
                {(v) => (
                  <If
                    when={playing()}
                    else={
                      <Press
                        name="Play the video"
                        onPress={() => playing.set(true)}
                        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 120, borderRadius: 8, backgroundColor: alpha(L.c().ink, 0.08) }}
                        hoverStyle={{ backgroundColor: alpha(L.c().ink, 0.14) }}
                      >
                        <Icon name="play" size={22} colour={L.c().accent} />
                        <Text style={[words(L, "600"), { color: L.c().ink }]}>Play the video</Text>
                      </Press>
                    }
                  >
                    {() => (
                      <If when={!broken()} else={<Button text="Open the video in the browser" kind="quiet" icon="external-link" onPress={() => void openLink(v().url).catch(() => undefined)} />}>
                        {() => <Video src={v().url} controls repeat muted onError={() => broken.set(true)} accessibilityLabel={`${titleOf(props.move)}, a video`} style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 8, backgroundColor: "#000000" }} />}
                      </If>
                    )}
                  </If>
                )}
              </If>
            </View>
          )}
        </If>
      )}
    </If>
  );
}

/** Everything about a move, under its row. */
function Details(props: { game: Game; who: string; face: () => Promise<Face | undefined>; move: Move; page: string; width: number; sheet: boolean; times: number }) {
  const L = look();
  const busy = signal(false);
  const wrong = signal("");
  const share = (pick: boolean) => {
    if (busy()) return;
    busy.set(true);
    wrong.set("");
    const { game, who, move, page } = props;
    props
      .face()
      .then((face) => shareMove(game, who, move, page, face, pick))
      .catch((error: unknown) => wrong.set(error instanceof Error ? error.message : "The card could not be made."))
      .finally(() => busy.set(false));
  };
  const chat = () => (props.sheet ? undefined : chatInUse());
  return (
    <View style={{ gap: 12, paddingHorizontal: 10, paddingTop: 4, paddingBottom: 14 }}>
      <Media move={props.move} width={props.width - 20} times={props.times} />
      <If when={drawable(props.move.input, props.game.prefix)}>{() => <DrawnInput input={props.move.input} game={props.game.prefix} />}</If>
      <Numbers game={props.game.prefix} move={props.move} across={props.width < 520 ? props.width - 20 : undefined} />
      <FrameBar move={props.move} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Button grow text={busy() ? "Making the card…" : props.sheet ? "Add to the message" : chat() ? `Share with ${chat()}` : "Share in a chat"} kind="main" disabled={!!busy()} onPress={() => share(false)} />
        </View>
        <If when={chat()}>{() => (
          // The same small button as in the other extensions of the library.
          <Press name="Share in another chat" small onPress={() => share(true)} style={{ width: L.finger ? 44 : 40, height: L.finger ? 44 : 40, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: L.c().glassRim, backgroundColor: alpha(L.c().ink, L.dark() ? 0.1 : 0.06) }} hoverStyle={{ backgroundColor: alpha(L.c().ink, 0.14) }}>
            <Icon name="share-2" size={18} colour={L.c().ink} />
          </Press>
        )}</If>
      </View>
      <If when={wrong()}>{(text) => <Text style={[words(L), { color: L.c().danger }]}>{text()}</Text>}</If>
      <If when={props.move.notes}>{(notes) => <Notes text={notes()} />}</If>
      <Facts facts={factsOf(props.move)} />
    </View>
  );
}

/** One move of the list: its input and its name, then its numbers. A press unfolds the rest under it. */
function MoveRow(props: { game: Game; move: Move; columns: NumberName[]; open: boolean; onPress: () => void }) {
  const L = look();
  // Read anew each time: the list gives the view of a row that left the screen to another move.
  const m = () => props.move;
  const under = () => (m().input === m().name ? "" : m().name);
  const spoken = () => [m().input, m().version ?? "", under(), ...props.columns.flatMap((c) => (m()[c] === undefined ? [] : [`${HEADS[c]} ${m()[c]}`]))].filter((s) => s !== "").join(", ");
  return (
    <Press
      name={spoken()}
      word={props.open ? "fold" : "unfold"}
      expanded={props.open}
      onPress={props.onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 50, paddingLeft: 10, paddingVertical: 5, borderRadius: 8 }}
      hoverStyle={{ backgroundColor: alpha(L.c().ink, HOVER) }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
          <Text style={[words(L, "700"), { color: L.c().ink, numberOfLines: 2, flexShrink: 1 }]}>{m().input}</Text>
          <If when={m().version}>{(text) => <Text style={[words(L, "600"), { color: L.c().accent, numberOfLines: 1 }]}>{text()}</Text>}</If>
        </View>
        <If when={under()}>{(text) => <Text style={[words(L), { color: L.c().inkQuiet, numberOfLines: props.open ? 4 : 1 }]}>{text()}</Text>}</If>
      </View>
      <Each of={props.columns} key={(c) => c}>
        {(c) => {
          const value = () => m()[c()];
          return (
            <View style={{ width: columnWidth(props.columns.length), paddingHorizontal: 2 }}>
              <Text style={[words(L, "600"), { color: value() === undefined ? L.c().inkFaint : valueColour(L, props.game.prefix, c(), value()!), textAlign: "center", fontVariant: ["tabular-nums"], numberOfLines: 2 }]}>{value() === undefined ? "–" : inColumn(value()!)}</Text>
            </View>
          );
        }}
      </Each>
    </Press>
  );
}

/** The browser of the moves. `sheet` is the plus menu's: its button adds the card to that chat's message. */
export function Browser(props: { sheet?: boolean }): JSX.Element {
  const L = look();
  const width = signal(0);
  const game = signal<Game>(GAMES[0]!);
  const who = signal("");
  const fighters = signal<Fighter[]>([]);
  const data = signal<Data | undefined>(undefined);
  const fresh = signal<Freshness>({ is: "never" });
  const failed = signal("");
  const fetches = signal(0);
  const choosing = signal<"game" | "who" | undefined>(undefined);
  const typed = signal("");
  const looked = signal("");
  const open = signal("");
  // Whose moves are drawn, and their mark: the wiki's answer takes their place only when it says something else.
  let drawn = { of: "", mark: "" };
  let fetchedAt = 0;
  const clear = () => {
    drawn = { of: "", mark: "" };
    fetchedAt = 0;
    data.set(undefined);
    open.set("");
    typed.set("");
  };
  const draw = (of: string, now: Data, mark: string) => {
    if (drawn.of === of && drawn.mark === mark) return;
    drawn = { of, mark };
    data.set(now);
  };
  let last: Last = { game: game().id, who: {}, recent: [], cast: {} };
  const recent = signal<Game[]>([]);
  // The characters picked last in each game, and the portraits of this one: none before they are known.
  const cast = signal<Record<string, string[]>>({});
  const faces = signal<Faces | undefined>(undefined);
  const faceOf = (name: string): Face | null | undefined => (faces() ? (faces()![name] ?? null) : undefined);
  // A move may be shared before the portraits have come: its card waits for them, but not for long.
  let facesCome: Promise<unknown> = Promise.resolve();
  const faceToShare = async (): Promise<Face | undefined> => {
    const [of, name] = [game(), who()];
    if (!faceOf(name)) await Promise.race([facesCome, new Promise((r) => setTimeout(r, 4000))]);
    return game() === of ? faces()?.[name] : undefined;
  };
  // Nothing is drawn before the last game is read: another one would flash by.
  const ready = signal(false);
  const drawRecent = () => {
    recent.set(last.recent.flatMap((r) => gameOf(r.id) ?? []));
    cast.set(Object.fromEntries(Object.entries(last.cast).map(([id, all]) => [id, all.map((r) => r.id)])));
  };
  // One after another, each on what is kept by then: the plus menu's sheet or another device may have picked since.
  let keeping: Promise<unknown> = Promise.resolve();
  const keep = (change: (from: Last) => Last) => {
    last = change(last);
    drawRecent();
    const mine = (keeping = keeping
      .then(async () => {
        const now = change((await keptLast()) ?? last);
        await keepLast(now);
        if (keeping !== mine) return;
        last = now;
        drawRecent();
      })
      .catch(() => undefined));
  };
  // Each load has a number: an answer for a character that is no longer shown changes nothing.
  let turn = 0;

  const age = () => (fetchedAt > 0 ? { ago: ago(fetchedAt, Date.now()) } : {});

  /** The game's characters: those kept, and the wiki's own, which are `newest`. */
  const loadFighters = async (g: Game, mine: number): Promise<{ all: Fighter[]; newest: Promise<Fighter[]> }> => {
    const kept = await keptFighters(g.id).catch(() => undefined);
    if (mine === turn && kept) fighters.set(kept);
    const now = fetchFighters(g).then((found) => {
      if (mine === turn) fighters.set(found);
      if (JSON.stringify(found) !== JSON.stringify(kept)) void keepFighters(g.id, found).catch(() => undefined);
      return found;
    });
    if (!kept) return { all: await now, newest: now };
    now.catch(() => undefined);
    return { all: kept, newest: now };
  };

  /** The portraits of the game's characters: those kept, then the wiki's own once in a while. A game without them shows letters. */
  const loadFaces = async (g: Game, newest: Promise<Fighter[]>, mine: number): Promise<void> => {
    const kept = await keptFaces(g.id).catch(() => undefined);
    if (mine === turn && kept) faces.set(kept.faces);
    try {
      const all = await newest;
      if (kept && !kept.late(all, Date.now())) return;
      // Over those that were kept: a page that lost its grid, as during an edit, takes none away.
      const now = { ...kept?.faces, ...(await fetchFaces(g, all)) };
      // They are the game's, and not one character's: a newer load of the same game takes them too.
      if (game() === g) faces.set(now);
      await keepFaces(g.id, now, Date.now());
    } catch {
      if (mine === turn && !kept) faces.set({});
    }
  };

  /** Keeps what the person picked: the game first of the recent ones, and its character first of its own. */
  const keepPick = (g: Game, name?: string) => {
    const now = Date.now();
    keep((from) => ({
      game: g.id,
      who: name ? { ...from.who, [g.id]: name } : from.who,
      recent: withRecent(from.recent, g.id, now),
      // Only a character that the person chose is a recent one, and not the first of the alphabet that a new game opens on.
      cast: name ? { ...from.cast, [g.id]: withRecent(from.cast[g.id] ?? [], name, now) } : from.cast,
    }));
  };

  /** Shows a character of a game. `picked` says that the person asked for it: only then is it kept as the last one. */
  const load = async (g: Game, name?: string, picked = true): Promise<void> => {
    const mine = ++turn;
    // At once, and not when the wiki has answered: a pane that closes before opens on this game again.
    // A refresh picks nothing, and so it keeps nothing.
    if (picked && (last.game !== g.id || last.recent[0]?.id !== g.id || (name && (name !== last.who[g.id] || last.cast[g.id]?.[0]?.id !== name)))) keepPick(g, name);
    const same = game() === g && who() === name;
    if (!same) {
      if (game() !== g) {
        fighters.set([]);
        faces.set(undefined);
      }
      clear();
    }
    game.set(g);
    who.set(name ?? last.who[g.id] ?? "");
    failed.set("");
    fresh.set({ is: "fetching", ...age() });
    try {
      const { all, newest } = await loadFighters(g, mine);
      // Another view may have picked a character of this game: the record says it.
      await keeping;
      if (mine !== turn) return;
      facesCome = loadFaces(g, newest, mine);
      const wanted = name ?? last.who[g.id];
      const fighter = all.find((f) => f.name === wanted) ?? all[0]!;
      const of = `${g.id}/${fighter.name}`;
      // The wiki may have lost the character that was open: another one's name never stands over those moves.
      if (drawn.of !== "" && drawn.of !== of) clear();
      who.set(fighter.name);
      if (picked && last.who[g.id] !== fighter.name) keep((from) => ({ ...from, who: { ...from.who, [g.id]: fighter.name } }));
      const kept = await keptData(g.id, fighter.name).catch(() => undefined);
      if (mine !== turn) return;
      if (kept && drawn.of !== of) {
        draw(of, kept.data, kept.mark);
        fetchedAt = kept.at ?? 0;
        fresh.set({ is: "fetching", ...age() });
      }
      const now = await fetchData(g, fighter);
      if (mine !== turn) return;
      // A page that lost its moves, as during an edit, never clears those that were kept.
      if (now.moves.length > 0 || !kept) {
        draw(of, now, markOfData(now));
        if (now.moves.length > 0) void keepData(g.id, fighter.name, now, kept?.mark).catch(() => undefined);
      }
      fetchedAt = Date.now();
      fetches.set(untracked(fetches) + 1);
      fresh.set({ is: "fresh", ago: ago(fetchedAt, fetchedAt) });
    } catch (error) {
      if (mine !== turn) return;
      // The kept numbers stay, with their age. An answer that says no is not a wiki out of reach: its own line says what is wrong.
      if (error instanceof Unreached) fresh.set({ is: "unreached", host: HOST, ...age() });
      else fresh.set(fetchedAt > 0 ? { is: "fresh", ago: ago(fetchedAt, Date.now()) } : { is: "never" });
      failed.set(error instanceof Unreached ? "The SuperCombo wiki is out of reach from here." : error instanceof Error ? error.message : "The wiki did not answer.");
    }
  };

  void keptLast()
    .then((kept) => ({ kept, read: true }), () => ({ kept: undefined, read: false }))
    .then(({ kept, read }) => {
      if (kept) last = kept;
      drawRecent();
      ready.set(true);
      // A record that could not be read, or a game that only a newer version knows, stays as it is until the person picks.
      return load(gameOf(kept?.game) ?? GAMES[0]!, undefined, read && (!kept || !!gameOf(kept.game)));
    });
  // One that comes before the last game is read has nothing to do: the first load fetches.
  onRefresh(() => (untracked(ready) ? load(untracked(game), untracked(who) || undefined, false) : undefined));
  effect(() => {
    const timer = setInterval(() => {
      if (untracked(fresh).is === "fresh") fresh.set({ is: "fresh", ago: ago(fetchedAt, Date.now()) });
    }, 60_000);
    return () => clearInterval(timer);
  });

  const moves = () => data()?.moves ?? [];
  const found = () => findMoves(moves(), typed(), game().prefix);
  const columns = () => columnsOf(moves(), width());
  const rows = (): Row[] => {
    const all: Row[] = [];
    const at = keysFor(moves());
    let section = "";
    for (const move of found()) {
      // What a search finds stands by how near it is, and not by its section.
      if (typed().trim() === "" && move.section !== section) all.push({ key: `s${all.length}`, is: "section", title: (section = move.section) });
      all.push({ key: `${game().id}/${who()}/${at.get(move)}`, is: "move", move });
    }
    return all;
  };
  let list: ListRef | undefined;
  /** A new search starts at its nearest move, wherever the list stood. */
  const search = (text: string) => {
    typed.set(text);
    list?.scrollToOffset({ offset: 0, animated: false });
  };
  /** Opens a move, or closes it. When one above it was open, its details leave: the list then puts the pressed row at its top, never out of sight. */
  const press = (key: string) => {
    const all = untracked(rows);
    const [was, now] = [all.findIndex((r) => r.key === open()), all.findIndex((r) => r.key === key)];
    open.set(was === now ? "" : key);
    if (was >= 0 && was < now) list?.scrollToIndex({ index: now, animated: false, viewPosition: 0 });
  };
  const choose = (what: "game" | "who") => {
    looked.set("");
    choosing.set(choosing() === what ? undefined : what);
  };
  const games = () => findNames(GAMES, looked(), (g) => `${g.name} ${g.also ?? ""}`);
  const names = () => findNames(fighters(), looked(), (f) => f.name);

  /** A game from the full list asks for its character next, and so does one in which the person has picked none; another recent one opens on its last. */
  const pick = (g: Game, listed: boolean) => {
    looked.set("");
    choosing.set(listed || (g !== game() && !last.cast[g.id]?.length) ? "who" : undefined);
    // The one that shows is kept as well: another view may have picked since.
    if (g !== game()) void load(g);
    else keepPick(g, last.cast[g.id]?.some((r) => r.id === who()) ? who() : undefined);
  };
  const pickWho = (name: string) => {
    choosing.set(undefined);
    if (name !== who()) void load(game(), name);
    else keepPick(game(), name);
  };
  /** The game in use is always the first of the recent ones, and so is its character. */
  const games5 = () => [game(), ...recent().filter((g) => g !== game())].slice(0, MOST_RECENT);
  const cast5 = () => {
    const known = fighters();
    const all = (cast()[game().id] ?? []).filter((name) => known.length === 0 || known.some((f) => f.name === name));
    return who() === "" ? all : [who(), ...all.filter((name) => name !== who())].slice(0, MOST_RECENT);
  };
  const side = L.finger ? 44 : 40;
  /** The width of a cell when five of them leave the arrow its room. */
  const fifth = () => Math.floor((width() - MORE() - APART) / MOST_RECENT) - RING - APART;
  /** A name needs more room than a logo: a narrow pane then shows fewer games. */
  const least = () => (games5().some((g) => !logoOf(g)) ? Math.ceil(56 * Math.min(fontScale(), 1.6)) : 48);
  const logoRoom = () => ({ width: Math.max(least(), Math.min(92, fifth())), height: side });
  const shape = () => shapeOf(faces() ?? {});
  const faceWidth = () => Math.max(side, Math.min(Math.round(side * shape()), fifth()));

  return (
    <View onLayout={(e) => width.set(e.bounds.size.width)} style={{ flex: 1, minHeight: 0, gap: 8 }}>
      <If when={ready() && width() > 0}>
        {() => (
          <View style={{ flex: 1, minHeight: 0, gap: 8 }}>
            <Recents what="Game" all="All games" now={game().id} items={games5()} keyOf={(g) => g.id} nameOf={(g) => g.name} cell={logoRoom().width} height={side} width={width()} open={choosing() === "game"} onPick={(g) => pick(g, false)} onAll={() => choose("game")}>
              {(g) => <GameLogo game={g()} room={logoRoom()} />}
            </Recents>
            <Recents what="Character" all="All characters" now={who()} items={cast5()} keyOf={(name) => name} nameOf={(name) => name} cell={faceWidth()} height={side} width={width()} open={choosing() === "who"} onPick={pickWho} onAll={() => choose("who")}>
              {(name) => <Portrait name={name()} face={faceOf(name())} width={faceWidth()} height={side} caption={game().caption} times={fetches()} />}
            </Recents>
            <If
              when={choosing()}
              else={
                <View style={{ flex: 1, minHeight: 0, gap: 6 }}>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12 }}>
                    <Text style={[L.ui("over", "700"), { color: L.c().ink, flexShrink: 1, numberOfLines: 1 }]}>{who()}</Text>
                    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: (fresh().is === "unreached" ? 270 : 150) * fontScale(), minWidth: 0 }}>
                      <Fresh state={fresh()} onRefresh={() => void load(game(), who() || undefined, false)} />
                    </View>
                  </View>
                  <SearchBox value={typed()} onChange={search} words={numbersButtons(game().prefix) ? "An input or a name" : "236, qcf hp, 2mk or a name"} name="Search the moves" />
                  <If when={data() && fresh().is !== "unreached" && failed()}>{(line) => <Text style={[words(L), { color: L.c().danger, paddingHorizontal: 10 }]}>{`Not updated. ${line()}`}</Text>}</If>
                  <If
                    when={data()}
                    else={
                      <If when={failed()} else={<PaneWaiting what="the frame data" />}>
                        {(line) => <PaneFailed what="The frame data did not come" line={line()} onRetry={() => void load(game(), who() || undefined, false)} />}
                      </If>
                    }
                  >
                    {(d) => (
                      <If when={d().moves.length > 0} else={<PaneEmpty icon="gauge" title={`No moves for ${who()} yet`} line="The wiki has a page for this character, but nobody has written its frame data." action={{ text: "Open the wiki", onPress: () => void openLink(d().page).catch(() => undefined) }} />}>
                        {() => (
                          <If when={rows().length > 0} else={<PaneEmpty icon="search" title="No move found" line={`Nothing of ${who()} matches “${typed()}”.`} />}>
                            {() => (
                              <View style={{ flex: 1, minHeight: 0 }}>
                                <View accessibilityElementsHidden style={{ flexDirection: "row", gap: 4, paddingLeft: 10, paddingBottom: 4, borderBottomWidth: 1, borderColor: alpha(L.c().ink, 0.12) }}>
                                  <Text style={[words(L), { color: L.c().inkQuiet, flex: 1, minWidth: 0, numberOfLines: 1 }]}>{`${found().length} ${found().length === 1 ? "move" : "moves"}`}</Text>
                                  <Each of={columns()} key={(c) => c}>
                                    {(c) => <Text style={[words(L), { color: L.c().inkQuiet, width: columnWidth(columns().length), textAlign: "center", numberOfLines: 1 }]}>{HEADS[c()]}</Text>}
                                  </Each>
                                </View>
                                <List
                                  ref={(node) => (list = node)}
                                  each={rows()}
                                  keyExtractor={(row) => row.key}
                                  estimatedItemSize={50}
                                  style={{ flex: 1, minHeight: 0 }}
                                  footer={
                                    <View style={{ paddingVertical: 14, paddingHorizontal: 10, alignItems: "flex-start", gap: 4 }}>
                                      <Text style={[words(L), { color: L.c().inkFaint }]}>Frame data and pictures: SuperCombo wiki, CC BY-SA 4.0</Text>
                                      <Button text={`Open ${who()} on the wiki`} kind="link" icon="external-link" onPress={() => void openLink(d().page).catch(() => undefined)} />
                                    </View>
                                  }
                                >
                                  {(row) => {
                                    const section = () => ((r) => (r.is === "section" ? r.title : ""))(row());
                                    const move = () => ((r) => (r.is === "move" ? r.move : undefined))(row());
                                    const opened = () => (move() && open() === row().key ? [move()!] : []);
                                    return (
                                      <If when={move()} else={<Text style={[words(L, "700"), { color: L.c().accent, paddingHorizontal: 10, paddingTop: 14, paddingBottom: 4 }]}>{section()}</Text>}>
                                        {(m) => (
                                          // One ground under the row and all that it opened, so that the open move is seen as one.
                                          <View style={{ borderRadius: 8, marginBottom: open() === row().key ? 10 : 0, backgroundColor: open() === row().key ? alpha(L.c().accent, L.dark() ? 0.14 : 0.1) : undefined }}>
                                            <MoveRow game={game()} move={m()} columns={columns()} open={open() === row().key} onPress={() => press(row().key)} />
                                            <Each of={opened()} key={(one) => `${row().key} ${JSON.stringify(one, Object.keys(one).sort())}`}>
                                              {(one) => <Details game={game()} who={who()} face={faceToShare} move={one()} page={d().page} width={width()} sheet={!!props.sheet} times={fetches()} />}
                                            </Each>
                                          </View>
                                        )}
                                      </If>
                                    );
                                  }}
                                </List>
                              </View>
                            )}
                          </If>
                        )}
                      </If>
                    )}
                  </If>
                </View>
              }
            >
              {(what) => (
                <View style={{ flex: 1, minHeight: 0, gap: 6 }}>
                  <SearchBox value={looked()} onChange={(text) => looked.set(text)} words={what() === "game" ? "Search the games" : "Search the characters"} />
                  <If when={what() === "game"} else={
                    <If when={names().length > 0} else={
                      <If when={fighters().length === 0} else={<PaneEmpty icon="search" title="No character found" />}>
                        {() => (
                          <If when={failed()} else={<PaneWaiting what="the characters" />}>
                            {(line) => <PaneFailed what="The characters did not come" line={line()} onRetry={() => void load(game(), who() || undefined, false)} />}
                          </If>
                        )}
                      </If>
                    }>
                      {() => (
                        <List each={names()} keyExtractor={(f) => f.name} estimatedItemSize={46} style={{ flex: 1, minHeight: 0 }}>
                          {(f) => <Choose name={f().name} face={faceOf(f().name)} shape={shape()} caption={game().caption} times={fetches()} on={f().name === who()} onPress={() => pickWho(f().name)} />}
                        </List>
                      )}
                    </If>
                  }>
                    {() => (
                      <If when={games().length > 0} else={<PaneEmpty icon="search" title="No game found" line="Only the games whose frame data the wiki keeps in its templates are here." />}>
                        {() => (
                          <List each={games()} keyExtractor={(g) => g.id} estimatedItemSize={46} style={{ flex: 1, minHeight: 0 }}>
                            {(g) => <Choose name={g().name} game={g()} on={g() === game()} onPress={() => pick(g(), true)} />}
                          </List>
                        )}
                      </If>
                    )}
                  </If>
                </View>
              )}
            </If>
          </View>
        )}
      </If>
    </View>
  );
}
