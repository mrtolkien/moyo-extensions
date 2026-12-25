// A match's card in a chat: the player that it was shared for with their champion, how it ended, their kills, deaths and assists,
// what they bought, and the champions of both teams. "Show the scoreboard" opens the ten players. Everything comes in the card's
// props and its pictures: the component reaches nothing.
import { Scroll, signal, View } from "nsh";
import { cardHeight, cardPictures, look, paneProps, start } from "moyo/kit";
import { FADE, type Icons, More, MORE, PAD, PHONE, Say, TALLEST, Tile } from "./draw";
import { clock, dayOf, type MatchCard, type Player, shownFor } from "./facts";
import { BESIDE, Deeds, Head, Scoreboard, Sides } from "./score";

function MatchView(props: { match: MatchCard }) {
  look();
  const m = props.match;
  const pictures = cardPictures();
  const everyone = m.teams.flatMap((t) => t.players);
  const shown = shownFor(m);
  const width = signal(0);
  const top = signal(0);
  const board = signal(0);
  /** A match that is shown for nobody opens on its scoreboard: it has nothing else to say. */
  const open = signal(!shown);
  const icons: Icons = {
    champion: (p: Player, size) => <Tile name={p.champion} size={size} sheet={m.champions} pictures={pictures} index={everyone.findIndex((o) => o.name === p.name && o.id === p.id)} src={p.me && size > 40 ? pictures[0] : undefined} zoom={1.12} />,
    item: (id, size) => <Tile name="Item" size={size} sheet={m.items} pictures={pictures} index={(m.icons ?? []).indexOf(id)} />,
  };
  const wide = () => width() >= PHONE;
  /** How large the ten champions face to face are: five on each side of the kills. */
  const face = () => (wide() ? Math.min(40, Math.floor((width() / 2 - 60) / 5)) : Math.max(16, Math.min(26, Math.floor((width() / 2 - 52) / 5))));
  /** The scoreboard scrolls in what the card's tallest size leaves it. */
  const room = () => Math.min(board(), TALLEST - top() - PAD * 2 - 10 - (shown ? MORE + 10 : 0));
  return (
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ padding: PAD, gap: 10 }}
      >
        <View onLayout={(e) => top.set(e.bounds.size.height)} style={{ gap: 10 }}>
          {/* Under each other, the ten players take the room of the head: the scoreboard names the result, and marks the player. */}
          <If when={shown && open() && width() < BESIDE + PAD * 2} else={<Head match={m} icons={icons} name />}>
            {() => <Say text={`${m.queue} · ${clock(m.seconds)} · ${dayOf(m.at)}`} quiet lines={1} />}
          </If>
          <If when={shown && !open()}>{() => <Deeds match={m} player={shown!.player} icons={icons} items={!!m.items} />}</If>
          <Each of={!open() && m.teams.length === 2 && width() > 0 ? [face()] : []} key={(size) => size}>
            {(size) => <Sides match={m} icons={icons} size={size()} />}
          </Each>
        </View>
        <If when={open()}>
          {() => (
            <Scroll scrollable={board() > room() + 1} {...FADE} style={{ height: board() === 0 ? undefined : room(), marginHorizontal: -4 }}>
              {/* The mark of the player goes 4 points past the row on each side: the scroll would cut it. */}
              <View onLayout={(e) => board.set(e.bounds.size.height)} style={{ paddingHorizontal: 4 }}>
                <Scoreboard match={m} icons={icons} width={width() - PAD * 2} items={!!m.items} />
              </View>
            </Scroll>
          )}
        </If>
        <If when={shown}>{() => <More open={open()} more="Show the scoreboard" less="Hide the scoreboard" onPress={() => open.set(!open())} />}</If>
      </View>
    </View>
  );
}

start(() => <MatchView match={paneProps() as unknown as MatchCard} />);
