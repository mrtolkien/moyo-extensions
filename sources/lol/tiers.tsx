// A tier list's card in a chat: the ten best champions of a role, a rank and a patch, each with its tier, how often it wins, and how
// often it is picked and banned. Everything comes in the card's props and its pictures: the component reaches nothing.
import { signal, Text, View } from "nsh";
import { alpha, cardHeight, cardPictures, look, paneProps, start } from "moyo/kit";
import { PAD, PHONE, Say, tierColour, Tile, words } from "./draw";
import { short, type Tiers } from "./facts";

const ROW = 32;

function TiersView(props: { tiers: Tiers }) {
  const L = look();
  const t = props.tiers;
  const pictures = cardPictures();
  const width = signal(0);
  const wide = () => width() >= PHONE;
  const percent = (n: number) => `${n.toFixed(1)}%`;
  const column = () => (wide() ? 58 : 53);
  /** The bold figures are wider. */
  const first = () => (wide() ? 62 : 58);
  /** A phone has no room for a role and three rates: a list of every role then leaves the bans out. */
  const bans = () => wide() || !t.rows.some((row) => row.lane);
  const gap = () => (wide() ? 8 : 6);
  return (
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ padding: PAD, gap: 8 }}
      >
        <View>
          <Text style={[L.title("size", "700"), { color: L.c().ink, numberOfLines: 1 }]}>{`${t.lane} · ${t.rank}`}</Text>
          <Say text={[t.patch, t.region, t.average ? `average ${t.average.toFixed(1)}% wins` : undefined].filter((w) => !!w).join(" · ")} quiet lines={1} />
        </View>
        <View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: gap() }}>
            <View style={{ flex: 1 }} />
            <Say text="Win" quiet right width={first()} lines={1} />
            <Say text="Pick" quiet right width={column()} lines={1} />
            <If when={bans()}>{() => <Say text="Ban" quiet right width={column()} lines={1} />}</If>
            <If when={wide()}>{() => <Say text="Games" quiet right width={58} lines={1} />}</If>
          </View>
          <Each of={t.rows} key={(row, i) => `${i}${row.champion}`}>
            {(row, i) => (
              <View
                accessibilityLabel={`${i() + 1}. ${row().champion}${row().lane ? `, ${row().lane}` : ""}, tier ${row().tier}: wins ${row().win.toFixed(1)}%, picked ${row().pick.toFixed(1)}%, banned ${row().ban.toFixed(1)}%`}
                style={{ flexDirection: "row", alignItems: "center", gap: gap(), height: ROW, borderTopWidth: 1, borderColor: alpha(L.c().ink, 0.08) }}
              >
                <Tile name={row().champion} size={26} sheet={t.icons} pictures={pictures} index={i()} />
                <View style={{ flex: 1, minWidth: 0, flexDirection: "row", gap: 6 }}>
                  <Say text={row().champion} bold lines={1} />
                  <If when={row().lane}>{(lane) => <Say text={lane()} quiet lines={1} fixed />}</If>
                </View>
                <Text style={[words(L, "700"), { color: tierColour(L, row().tier), width: 24, flexShrink: 0 }]}>{row().tier}</Text>
                <Say text={percent(row().win)} bold right width={first()} lines={1} />
                <Say text={percent(row().pick)} right width={column()} lines={1} />
                <If when={bans()}>{() => <Say text={percent(row().ban)} right width={column()} lines={1} />}</If>
                <If when={wide()}>{() => <Say text={short(row().games)} quiet right width={58} lines={1} />}</If>
              </View>
            )}
          </Each>
        </View>
      </View>
    </View>
  );
}

start(() => <TiersView tiers={paneProps() as unknown as Tiers} />);
