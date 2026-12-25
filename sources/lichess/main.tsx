// The games of a player of the site (`site.ts`), in a sidebar. It opens on the games it kept, the newest first, each one its
// final board with who it was against and how it ended, and fetches the newest behind them when it opens and every 30
// minutes while it shows; the site out of reach keeps them in view. A press on a game opens it in a pane of its own
// (`game.tsx`). With no player yet, the pane itself asks who the person is on the site, and keeps the answer on their
// devices.
//
// A link to a game of the site that the person types in a chat becomes the game's board (`onLink`): Moyo runs this file
// hidden for it, and the card is the one that the game's pane shares.
import { Scroll, signal, Text, View } from "nsh";
import { Button, look, onLink, onRefresh, openPane, Press, start, TextField } from "moyo/kit";
import { boardProps, ratioOf } from "./card";
import { replay } from "./chess";
import { Board, finalOf, stillOf } from "./chessboard";
import { type Game, keep, keepMe, kept, keptMe, type Me } from "./kept";
import { Glass, Line, Player, SMALL } from "./parts";
import { addressOf, fetchGames, fetchLinked, findPlayer, readLink, SITE } from "./site";

onLink(async (link) => {
  const named = readLink(link.url);
  const game = named && (await fetchLinked(named.id));
  if (!game) return undefined;
  const end = game.moves.length / 2;
  const move = Math.min(end, named.move ?? end);
  const tree = { trunk: game.moves, branches: [], ...(game.setup ? { setup: game.setup } : {}) };
  const picture = await stillOf(replay(game.setup, game.moves, move), { flipped: named.flipped });
  return {
    title: `${game.white} against ${game.black}`,
    ...(game.result ? { text: game.result } : {}),
    ...(picture ? { picture } : {}),
    pictureShape: "square",
    colour: "success",
    facts: factsOf(game),
    link: { text: `Open on ${SITE.name}`, url: addressOf(game.id) },
    component: "board",
    fullWidth: true,
    ratio: ratioOf(1),
    props: JSON.parse(JSON.stringify(boardProps(tree, { line: "", move }, {}, named.flipped))) as Record<string, never>,
  };
});

/** The few facts of a game that its card shows beside the board. */
const factsOf = (g: { clock: string; rules?: string; opening?: string }) => [
  { name: "Clock", value: g.clock },
  ...(g.rules ? [{ name: "Rules", value: g.rules }] : []),
  ...(g.opening ? [{ name: "Opening", value: g.opening }] : []),
];

/** How fresh the list is: fetched, fetching, out of reach, or never fetched. */
export type Fresh = { is: "fresh"; ago: string } | { is: "fetching"; ago?: string } | { is: "unreached"; ago?: string } | { is: "never" };

/** The list's top line. */
export function freshLine(f: Fresh): string {
  if (f.is === "fresh") return `Updated ${f.ago}`;
  if (f.is === "fetching") return "Updating…";
  if (f.is === "unreached") return f.ago ? `Updated ${f.ago} · ${SITE.host} is out of reach from here` : `${SITE.host} is out of reach from here`;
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
  if (days < 60) return `${days} day${days === 1 ? "" : "s"} ago`;
  return days < 700 ? `${Math.round(days / 30.4)} months ago` : `${Math.round(days / 365)} years ago`;
}

/** The same in a tile's few letters: "15h", "3d". */
export function shortAgoOf(at: number, now: number): string {
  const [many = "", unit = ""] = agoOf(at, now).split(" ");
  const short: Record<string, string> = { minute: "min", hour: "h", day: "d", month: "mo", year: "y" };
  return many === "just" ? "now" : many + (short[unit.replace(/s$/, "")] ?? unit);
}

/** The room around the list and between its boards, and the narrowest board: a sidebar narrower than two of them shows one a row. */
const PAD = 14;
const GAP = 12;
const NARROWEST = 132;

/** How many boards a row holds in a list `width` points wide, and each one's side. */
export function tilesOf(width: number): { across: number; side: number } {
  const room = Math.max(0, width - PAD * 2);
  const across = Math.max(1, Math.min(4, Math.floor((room + GAP) / (NARROWEST + GAP))));
  return { across, side: Math.max(NARROWEST / 2, Math.floor((room - GAP * (across - 1)) / across)) };
}

function GameTile(props: { game: Game; now: number; side: number }) {
  const L = look();
  const g = () => props.game;
  const colour = () => (g().outcome === "won" ? L.c().success : g().outcome === "lost" ? L.c().danger : L.c().inkQuiet);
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
        <Board position={finalOf(g().final, g().last)} flipped={g().side === "b"} small name={`The board of the game against ${g().opponent}`} />
      </View>
      <View style={{ gap: 1 }}>
        <Player side={g().side} name={g().opponent} rating={g().rating} />
        <Line text={g().result} under lines={1} colour={colour()} />
        <Line text={`${g().rules ?? g().clock} · ${shortAgoOf(g().ended, props.now)}`} under faint lines={1} />
      </View>
    </Press>
  );
}

/** The pane with no player yet: it asks who the person is on the site, and looks the answer up there. */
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
      else said.set(`${SITE.host} knows no player named “${typed().trim()}”. Type the name as your profile there writes it.`);
    } catch {
      said.set(`${SITE.host} is out of reach from here. Try again in a moment.`);
    } finally {
      looking.set(false);
    }
  };
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 20, gap: 12 }}>
      <View style={{ gap: 4 }}>
        <Text style={[L.title("size", "700"), { color: L.c().ink }]}>Your games of chess</Text>
        <Line text={`Type your name on ${SITE.name}. Your last games show here, each on its final board.`} under />
      </View>
      <TextField value={typed()} onChange={(v) => typed.set(v)} autoCapitalize="none" autoCorrect={false} placeholder={`Your name on ${SITE.name}`} accessibilityLabel={`Your name on ${SITE.name}`} font={{ ...L.ui("size"), color: L.c().ink }} style={[L.ui("size"), { color: L.c().ink, height: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: L.c().edge, backgroundColor: L.c().well }]} onSubmit={() => void find()} />
      <View style={{ flexDirection: "row" }}>
        <Button kind="main" grow text={looking() ? "Looking…" : "Show my games"} disabled={looking()} onPress={() => void find()} />
      </View>
      <If when={said()}>{(s) => <Line text={s()} under colour={L.c().warning} />}</If>
    </View>
  );
}

function Games() {
  const L = look();
  /** Who the person is on the site: none until the records answer, `null` when they said nothing yet. */
  const me = signal<Me | null | undefined>(undefined);
  const games = signal<Game[]>([]);
  const fresh = signal<Fresh>({ is: "never" });
  let fetchedAt: number | undefined;
  /** The list's width, from which its rows of boards are laid out: a sidebar's usual width until it is measured. */
  const width = signal(320);
  const tiles = () => tilesOf(width());

  const readMe = async () => {
    const now = (await keptMe().catch(() => undefined)) ?? null;
    if (now?.id !== me()?.id || me() === undefined) {
      const known = now ? await kept(now.id).catch(() => []) : [];
      me.set(now);
      games.set(known);
      fetchedAt = undefined;
    }
  };
  const refresh = async () => {
    await readMe();
    const who = me();
    if (!who) return;
    const ago = () => (fetchedAt ? agoOf(fetchedAt, Date.now()) : undefined);
    fresh.set({ is: "fetching", ago: ago() });
    try {
      const fetched = await fetchGames(who.id);
      // The person changed player while the site answered: these games are not theirs any more.
      if (me()?.id !== who.id) return;
      games.set(await keep(fetched, who.id));
      fetchedAt = Date.now();
      fresh.set({ is: "fresh", ago: "just now" });
    } catch {
      if (me()?.id !== who.id) return;
      fresh.set({ is: "unreached", ago: ago() });
    }
  };
  const count = (outcome: Game["outcome"]) => games().filter((g) => g.outcome === outcome).length;
  const share = (outcome: Game["outcome"]): `${number}%` => `${(100 * count(outcome)) / games().length}%`;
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
            <If
              when={games().length > 0}
              else={
                <If when={fresh().is === "fresh"}>
                  <Line text={`${who().name} has no finished game on ${SITE.name} yet. Each one shows here once it ends.`} under />
                </If>
              }
            >
              <View style={{ gap: 5 }}>
                <View style={{ flexDirection: "row", height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: L.c().danger }}>
                  <View style={{ width: share("won"), backgroundColor: L.c().success }} />
                  <View style={{ width: share("drawn"), backgroundColor: L.c().inkFaint }} />
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Line text={`${count("won")} won`} under colour={L.c().success} />
                  <Line text={`${count("drawn")} drawn`} under />
                  <Line text={`${count("lost")} lost`} under colour={L.c().danger} />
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
