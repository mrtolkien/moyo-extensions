// OGS: the games of a player of online-go.com, in a sidebar. It opens on the games it kept, the newest first, each one its
// final board with who it was against and how it ended, and fetches behind them when it opens and every 30 minutes while it
// shows; online-go.com out of reach keeps them in view. The moves of the newest games are fetched one by one behind the
// list, so that each board shows without the game being opened. A press on a game opens it in a pane of the strip
// (`game.tsx`). With no player number yet, it says how to give one.
import { Scroll, signal, Text, View } from "nsh";
import { onRefresh, openPane, setting, start } from "moyo/kit";
import { fetchGames, fetchMoves, type Game, keep, keepMoves, kept } from "./api";
import { movesOfLetters, replay } from "./go";
import { GoBoard } from "./goban";
import { Btn, colours, Empty, Line, SIZE } from "./parts";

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
/** The newest games whose moves are fetched behind the list, and the rest between two fetches, in milliseconds. */
export const FILLED = 24;
const REST = 350;

/** How many boards a row holds in a list `width` points wide, and each one's side. */
export function tilesOf(width: number): { across: number; side: number } {
  const room = Math.max(0, width - PAD * 2);
  const across = Math.max(1, Math.min(4, Math.floor((room + GAP) / (NARROWEST + GAP))));
  return { across, side: Math.floor((room - GAP * (across - 1)) / across) };
}

function GameTile(props: { game: Game; now: number; side: number }) {
  const c = colours();
  const g = () => props.game;
  /** The game's last position, once its moves were fetched: a game whose moves did not come yet has none to draw. */
  const final = () => {
    const known = g().moves;
    if (known === undefined) return undefined;
    const moves = movesOfLetters(known, g().first ?? "b");
    return replay(g().size, moves, moves.length, g().setup);
  };
  return (
    <View
      accessibilityLabel={`Against ${g().opponent}, ${g().result}`}
      onPress={() => {
        void openPane("game", { game: g().id }, `Against ${g().opponent}`).catch(() => undefined);
      }}
      style={{ width: props.side, gap: 6 }}
    >
      <View style={{ width: props.side, height: props.side, borderRadius: 6, boxShadow: "0px 3px 10px #00000040" }}>
        <If
          when={final()}
          else={
            <View style={{ width: props.side, height: props.side, borderRadius: 6, backgroundColor: c.fill, alignItems: "center", justifyContent: "center" }}>
              <Line text={`${g().size}×${g().size}`} under />
            </View>
          }
        >
          {(p) => <GoBoard position={p()} small name={`The board of the game against ${g().opponent}`} />}
        </If>
      </View>
      <View style={{ gap: 1 }}>
        <Line text={`${g().colour === "b" ? "●" : "○"} ${g().opponent} · ${g().rank}`} bold lines={1} />
        <Line text={g().result} under lines={1} colour={g().won ? c.green : c.red} />
        <Line text={`${g().size}×${g().size} · ${agoOf(g().ended, props.now)}`} under lines={1} />
      </View>
    </View>
  );
}

function Games() {
  const c = colours();
  /** The player's number, none until the settings answer, empty when none was given. */
  const player = signal<string | undefined>(undefined);
  const games = signal<Game[]>([]);
  const fresh = signal<Fresh>({ is: "never" });
  let fetchedAt: number | undefined;
  /** The list's width, from which its rows of boards are laid out: a sidebar's usual width until it is measured. */
  const width = signal(320);
  const tiles = () => tilesOf(width());

  let filling = false;
  /** Fetches the moves of the newest games that have none, one by one: each board then shows. A fetch that fails ends it until the next refresh. */
  const fill = async () => {
    if (filling) return;
    filling = true;
    try {
      for (const g of games().slice(0, FILLED)) {
        if (g.moves !== undefined) continue;
        const fetched = await fetchMoves(g.id);
        await keepMoves(g, fetched);
        games.set(games().map((one) => (one.id === g.id ? { ...one, ...fetched } : one)));
        await new Promise((done) => setTimeout(done, REST));
      }
    } catch {
      // online-go.com out of reach or slowing this device down: the boards that came stay.
    } finally {
      filling = false;
    }
  };

  /** The player's number, read again at each fetch: the person may have changed it in Moyo's settings since. */
  const readPlayer = async () => {
    const now = String((await setting<string>("player").catch(() => "")) ?? "").trim();
    if (now !== player()) {
      player.set(now);
      const id = Number(now);
      games.set(Number.isInteger(id) && id > 0 ? await kept(id).catch(() => []) : []);
    }
  };
  const refresh = async () => {
    await readPlayer();
    const id = Number(player());
    if (!Number.isInteger(id) || id <= 0) return;
    const ago = () => (fetchedAt ? agoOf(fetchedAt, Date.now()) : undefined);
    fresh.set({ is: "fetching", ago: ago() });
    try {
      games.set(await keep(await fetchGames(id), id));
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

  return (
    <If
      when={player() !== ""}
      else={<Empty title="Which player are you?" line="Type your player number of OGS in Moyo's settings: Extensions, then OGS. It is in your profile's address on online-go.com." />}
    >
      <Scroll style={{ flex: 1 }} contentStyle={{ padding: PAD, gap: 12 }} onLayout={(e) => width.set(e.bounds.size.width)}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: SIZE.title, fontWeight: "700", color: c.ink, numberOfLines: 1 }}>{`Your games · ${games().length}`}</Text>
            <Line text={freshLine(fresh())} under colour={fresh().is === "unreached" ? c.warn : c.faint} />
          </View>
          <Btn text="↻" name="Fetch again" onPress={() => void refresh()} />
        </View>
        <If when={games().length > 0}>
          <View style={{ gap: 5 }}>
            <View style={{ flexDirection: "row", height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: `${c.red}66` }}>
              <View style={{ width: `${(100 * won()) / games().length}%`, backgroundColor: c.green }} />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Line text={`${won()} won`} under colour={c.green} />
              <Line text={`${games().length - won()} lost`} under colour={c.red} />
            </View>
          </View>
        </If>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: GAP, rowGap: 16 }}>
          <Each of={games()} key={(g) => g.id}>
            {(g) => <GameTile game={g()} now={Date.now()} side={tiles().side} />}
          </Each>
        </View>
      </Scroll>
    </If>
  );
}

start(() => <Games />);
