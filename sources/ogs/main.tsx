// OGS: the games of a player of online-go.com, in a sidebar. It opens on the games it kept, the newest first, and fetches
// behind them when it opens and every 30 minutes while it shows; online-go.com out of reach keeps them in view. A press on a
// game opens it in a pane of the strip (`game.tsx`). With no player number yet, it says how to give one.
import { Scroll, signal, View } from "nsh";
import { onRefresh, openPane, setting, start } from "moyo/kit";
import { fetchGames, type Game, keep, kept } from "./api";
import { movesOfLetters, replay } from "./go";
import { GoBoard } from "./goban";
import { Btn, colours, Empty, Line } from "./parts";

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

/** The size of a game's final board in its row. */
const SMALL = 40;

function GameRow(props: { game: Game; now: number }) {
  const c = colours();
  const g = () => props.game;
  /** The game's last position, once its moves were fetched: a game never opened has none to draw. */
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
      style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 }}
    >
      <View style={{ width: SMALL }}>
        <If
          when={final()}
          else={
            <View style={{ width: SMALL, height: SMALL, borderRadius: 4, backgroundColor: c.fill, alignItems: "center", justifyContent: "center" }}>
              <Line text={`${g().size}×${g().size}`} under />
            </View>
          }
        >
          {(p) => <GoBoard position={p()} small name={`The board of the game against ${g().opponent}`} />}
        </If>
      </View>
      <View style={{ flex: 1 }}>
        <Line text={`${g().colour === "b" ? "●" : "○"} ${g().opponent} · ${g().rank}`} bold lines={1} />
        <Line text={`${g().result} · ${g().size}×${g().size} · ${agoOf(g().ended, props.now)}`} under lines={1} colour={g().won ? c.green : c.faint} />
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
    } catch {
      fresh.set({ is: "unreached", ago: ago() });
    }
  };
  onRefresh(refresh);
  void refresh();

  return (
    <If
      when={player() !== ""}
      else={<Empty title="Which player are you?" line="Type your player number of OGS in Moyo's settings: Extensions, then OGS. It is in your profile's address on online-go.com." />}
    >
      <Scroll style={{ flex: 1 }} contentStyle={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "flex-end" }}>
          <Line text={freshLine(fresh())} under colour={fresh().is === "unreached" ? c.warn : c.faint} />
          <Btn text="↻" name="Fetch again" onPress={() => void refresh()} />
        </View>
        <Line text={`Your games · ${games().length}`} bold />
        <Each of={games()} key={(g) => g.id}>
          {(g) => <GameRow game={g()} now={Date.now()} />}
        </Each>
      </Scroll>
    </If>
  );
}

start(() => <Games />);
