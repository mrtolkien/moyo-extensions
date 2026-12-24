// OGS: the games of a player of online-go.com, in a sidebar. It opens on the games it kept, the newest first, each one its
// final board with who it was against and how it ended, and fetches the newest ten behind them when it opens and every 30
// minutes while it shows; online-go.com out of reach keeps them in view. The moves of the newest games are fetched a few
// at a time behind the list, so that each board shows without the game being opened. A press on a game opens it in a pane
// of the strip (`game.tsx`). With no player yet, the pane itself asks who the person is on online-go.com, by name or by
// number, and keeps the answer on their devices.
//
// A link to a game of online-go.com that the person types in a chat becomes the game's board (`onLink`): Moyo runs this
// file hidden for it, and the card is the one that the game's pane shares.
import { Scroll, signal, Text, View } from "nsh";
import { Button, look, onLink, onRefresh, openPane, Press, setting, start, TextField } from "moyo/kit";
import { fetchGame, fetchGames, fetchMoves, findPlayer, type Game, keep, keepMe, keepMoves, kept, keptMe, type Me, NEWEST } from "./api";
import { boardProps, ratioOf } from "./card";
import { movesOfLetters, replay } from "./go";
import { GoBoard, stillOf } from "./goban";
import { Glass, Line, SMALL } from "./parts";

onLink(async (link) => {
  const id = Number(/^https:\/\/online-go\.com\/game\/(\d+)/.exec(link.url)?.[1]);
  if (!Number.isInteger(id) || id <= 0) return undefined;
  const game = await fetchGame(id);
  const trunk = movesOfLetters(game.moves.moves, game.moves.first);
  const tree = { trunk, branches: [], first: game.moves.first };
  const picture = await stillOf(replay(game.size, trunk, trunk.length, game.moves.setup));
  return {
    title: `${game.black} against ${game.white}`,
    ...(game.result ? { text: game.result } : {}),
    ...(picture ? { picture } : {}),
    pictureShape: "square",
    colour: "success",
    facts: [
      { name: "Board", value: `${game.size}×${game.size}` },
      { name: "Moves", value: String(trunk.length) },
    ],
    component: "board",
    fullWidth: true,
    ratio: ratioOf(1),
    props: JSON.parse(JSON.stringify(boardProps(game.size, tree, { line: "", move: trunk.length }, {}, game.moves.setup))) as Record<string, never>,
  };
});

/** How fresh the list is: fetched, fetching, out of reach, or never fetched. */
export type Fresh = { is: "fresh"; ago: string } | { is: "fetching"; ago?: string } | { is: "unreached"; ago?: string } | { is: "never" };

/** The list's top line. */
export function freshLine(f: Fresh): string {
  if (f.is === "fresh") return `Updated ${f.ago}`;
  if (f.is === "fetching") return "Updating…";
  if (f.is === "unreached") return f.ago ? `Updated ${f.ago} · online-go.com is out of reach from here` : "online-go.com is out of reach from here";
  return "Not fetched yet";
}

/** How long ago a time was, in a few words. */
export function agoOf(at: number, now: number): string {
  const minutes = Math.round((now - at) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** The room around the list and between its boards, and the narrowest board: a sidebar narrower than two of them shows one a row. */
const PAD = 14;
const GAP = 12;
const NARROWEST = 116;
/** How many games' moves are fetched at the same time behind the list. */
const AT_ONCE = 3;

/** How many boards a row holds in a list `width` points wide, and each one's side. */
export function tilesOf(width: number): { across: number; side: number } {
  const room = Math.max(0, width - PAD * 2);
  const across = Math.max(1, Math.min(4, Math.floor((room + GAP) / (NARROWEST + GAP))));
  return { across, side: Math.max(NARROWEST / 2, Math.floor((room - GAP * (across - 1)) / across)) };
}

function GameTile(props: { game: Game; now: number; side: number }) {
  const L = look();
  const g = () => props.game;
  /** The game's last position, once its moves were fetched: a game whose moves did not come yet has none to draw. */
  const final = () => {
    const known = g().moves;
    if (known === undefined) return undefined;
    const moves = movesOfLetters(known, g().first ?? "b");
    return replay(g().size, moves, moves.length, g().setup);
  };
  return (
    <Press
      name={`Against ${g().opponent}, ${g().result}`}
      word="open"
      onPress={() => {
        void openPane("game", { game: g().id }, `Against ${g().opponent}`).catch(() => undefined);
      }}
      // Its ring goes round the board and the words, in the gap between two games.
      style={{ width: props.side + 8, margin: -4, padding: 4, gap: 6, borderRadius: 9 }}
    >
      <View style={{ width: props.side, height: props.side, borderRadius: 6, boxShadow: "0px 3px 10px #00000040" }}>
        <If
          when={final()}
          else={
            <View style={{ width: props.side, height: props.side, borderRadius: 6, backgroundColor: L.c().well, borderWidth: 1, borderColor: L.c().hairline, alignItems: "center", justifyContent: "center" }}>
              <Line text={`${g().size}×${g().size}`} under />
            </View>
          }
        >
          {(p) => <GoBoard position={p()} small name={`The board of the game against ${g().opponent}`} />}
        </If>
      </View>
      <View style={{ gap: 1 }}>
        <Line text={`${g().colour === "b" ? "●" : "○"} ${g().opponent} · ${g().rank}`} bold lines={1} />
        <Line text={g().result} under lines={1} colour={g().won ? L.c().success : L.c().danger} />
        <Line text={`${g().size}×${g().size} · ${agoOf(g().ended, props.now)}`} under faint lines={1} />
      </View>
    </Press>
  );
}

/** The pane with no player yet: it asks who the person is on online-go.com, and looks the answer up there. */
function Who(props: { onFound: (who: Me) => void }) {
  const L = look();
  const typed = signal("");
  const said = signal<string | undefined>(undefined);
  const looking = signal(false);
  const find = async () => {
    if (looking() || typed().trim() === "") return;
    looking.set(true);
    said.set(undefined);
    try {
      const who = await findPlayer(typed());
      if (who) props.onFound(who);
      else said.set(`online-go.com knows no player named “${typed().trim()}”. Type the name as your profile there writes it.`);
    } catch {
      said.set("online-go.com is out of reach from here. Try again in a moment.");
    } finally {
      looking.set(false);
    }
  };
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 20, gap: 12 }}>
      <View style={{ gap: 4 }}>
        <Text style={[L.title("size", "700"), { color: L.c().ink }]}>Your games of Go</Text>
        <Line text="Type your name on online-go.com, or your player number. Your last games show here, each on its final board." under />
      </View>
      <TextField value={typed()} onChange={(v) => typed.set(v)} autoCapitalize="none" autoCorrect={false} placeholder="Your name on online-go.com" accessibilityLabel="Your name on online-go.com" font={{ ...L.ui("size"), color: L.c().ink }} style={[L.ui("size"), { color: L.c().ink, height: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: L.c().edge, backgroundColor: L.c().well }]} onSubmit={() => void find()} />
      <View style={{ flexDirection: "row" }}>
        <Button kind="main" grow text={looking() ? "Looking…" : "Show my games"} disabled={looking()} onPress={() => void find()} />
      </View>
      <If when={said()}>{(s) => <Line text={s()} under colour={L.c().warning} />}</If>
    </View>
  );
}

function Games() {
  const L = look();
  /** Who the person is on online-go.com: none until the records answer, `null` when they said nothing yet. */
  const me = signal<Me | null | undefined>(undefined);
  const games = signal<Game[]>([]);
  const fresh = signal<Fresh>({ is: "never" });
  let fetchedAt: number | undefined;
  /** The list's width, from which its rows of boards are laid out: a sidebar's usual width until it is measured. */
  const width = signal(320);
  const tiles = () => tilesOf(width());

  let filling = false;
  /**
   * Fetches the moves of the newest games that have none, a few at a time: each board then shows. A fetch that fails ends
   * it until the next refresh.
   */
  const fill = async () => {
    if (filling) return;
    filling = true;
    try {
      const todo = games().slice(0, NEWEST).filter((g) => g.moves === undefined);
      for (let i = 0; i < todo.length; i += AT_ONCE) {
        await Promise.all(
          todo.slice(i, i + AT_ONCE).map(async (g) => {
            const fetched = await fetchMoves(g.id);
            await keepMoves(g, fetched);
            games.set(games().map((one) => (one.id === g.id ? { ...one, ...fetched } : one)));
          }),
        );
      }
    } catch {
      // online-go.com out of reach or slowing this device down: the boards that came stay.
    } finally {
      filling = false;
    }
  };

  /** Who the person is: what they typed in the pane, or the player number of Moyo's settings, as OGS asked before. */
  const readMe = async () => {
    const said = await keptMe().catch(() => undefined);
    // What the pane kept wins, a change of player too (the number 0); else the number of Moyo's settings.
    const typed = said ? "" : String((await setting<string>("player").catch(() => "")) ?? "").trim();
    const id = said ? said.id : Number(typed);
    const now: Me | null = Number.isInteger(id) && id > 0 ? (said ?? { id, name: String(id) }) : null;
    if (now?.id !== me()?.id || me() === undefined) {
      me.set(now);
      games.set(now ? await kept(now.id).catch(() => []) : []);
    }
  };
  const refresh = async () => {
    await readMe();
    const who = me();
    if (!who) return;
    const ago = () => (fetchedAt ? agoOf(fetchedAt, Date.now()) : undefined);
    fresh.set({ is: "fetching", ago: ago() });
    try {
      games.set(await keep(await fetchGames(who.id), who.id));
      fetchedAt = Date.now();
      fresh.set({ is: "fresh", ago: "just now" });
      void fill();
    } catch {
      fresh.set({ is: "unreached", ago: ago() });
    }
  };
  const won = () => games().filter((g) => g.won).length;
  onRefresh(refresh);
  void refresh();

  // The root is a view of its own, there from the first frame, whatever the answers that the `If`s under it wait for.
  return (
    <View style={{ flex: 1 }}>
    <If when={me() !== undefined}>
      <If
        when={me()}
        else={
          <Who
            onFound={(who) => {
              void keepMe(who)
                .catch(() => undefined)
                .then(refresh);
            }}
          />
        }
      >
        {(who) => (
          <Scroll style={{ flex: 1 }} contentStyle={{ padding: PAD, gap: 12 }} onLayout={(e) => (e.bounds.size.width > 0 ? width.set(e.bounds.size.width) : undefined)}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[L.title("size", "700"), { color: L.c().ink, numberOfLines: 1 }]}>{`Your games · ${games().length}`}</Text>
                <Line text={freshLine(fresh())} under colour={fresh().is === "unreached" ? L.c().warning : L.c().inkFaint} />
              </View>
              <Glass icon="refresh-cw" name="Fetch again" onPress={() => void refresh()} />
            </View>
            <If when={games().length > 0}>
              <View style={{ gap: 5 }}>
                <View style={{ flexDirection: "row", height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: L.c().danger }}>
                  <View style={{ width: `${(100 * won()) / games().length}%`, backgroundColor: L.c().success }} />
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Line text={`${won()} won`} under colour={L.c().success} />
                  <Line text={`${games().length - won()} lost`} under colour={L.c().danger} />
                </View>
              </View>
            </If>
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: GAP, rowGap: 16 }}>
              <Each of={games()} key={(g) => g.id}>
                {(g) => <GameTile game={g()} now={Date.now()} side={tiles().side} />}
              </Each>
            </View>
            <View style={{ alignItems: "center", paddingTop: 4 }}>
              <Button
                kind="link"
                {...SMALL}
                name="Change the player"
                text={`Not ${who().name}? Change player`}
                onPress={() => {
                  void keepMe(undefined)
                    .catch(() => undefined)
                    .then(() => (me.set(null), games.set([])));
                }}
              />
            </View>
          </Scroll>
        )}
      </If>
    </If>
    </View>
  );
}

start(() => <Games />);
