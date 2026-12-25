// The win rate of each deck's colours in a set, the best first: a bar to the right of the average wins more than it, and one to
// the left wins less. On a computer each row also says how many of the decks play these colours. A switch counts
// the games of all players, or of the high ranks alone.
import { signal, Text, View } from "nsh";
import { cardHeight, look, paneProps, start } from "moyo/kit";
import { ColorChart, Foot, words } from "./parts";
import { type ColorStats, percent, type Rank } from "./stats";

function Colors(props: { stats: ColorStats }) {
  const L = look();
  const s = props.stats;
  const rank = signal<Rank>("all");
  const shown = () => s.ranks[rank()] ?? s.ranks.all;
  const width = signal(0);
  return (
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ padding: 12, gap: 8 }}
      >
        <View>
          <Text style={[words(L, "700"), { color: L.c().ink }]}>{`${s.set} deck colors`}</Text>
          <Text style={[words(L), { color: L.c().inkQuiet }]}>{`${percent(shown().average)} on average in ${shown().games.toLocaleString("en-US")} games`}</Text>
        </View>
        <ColorChart rows={shown().rows} average={shown().average} narrow={width() < 400} />
        <Foot of={s} shown={rank()} onPick={(r) => rank.set(r)} narrow={width() < 400} />
      </View>
    </View>
  );
}

start(() => <Colors stats={paneProps() as unknown as ColorStats} />);
