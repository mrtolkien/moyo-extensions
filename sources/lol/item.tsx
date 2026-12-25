// An item's card in a chat: its picture, its name and its cost, what it gives, its effects with their numbers, and the items that
// it is built from. Everything comes in the card's props and its pictures: the component reaches nothing.
import { signal, Text, View } from "nsh";
import { alpha, cardHeight, cardPictures, look, paneProps, start } from "moyo/kit";
import { Fold, PAD, PHONE, Say, TALLEST, Tile, words } from "./draw";
import type { Item } from "./facts";

/** The game's gold, darker on a light card, at 4.5:1 or more on each. */
const GOLD = ["#e6c66a", "#735400"] as const;

/** "+36 attack damage" as its number and its words. */
export function statOf(stat: string): { value: string; name: string } {
  const m = /^([+-][\d.]+%?)\s*(.*)$/.exec(stat);
  return m ? { value: m[1]!, name: m[2]! } : { value: "", name: stat };
}

function ItemView(props: { item: Item & { face?: boolean } }) {
  const L = look();
  const i = props.item;
  const pictures = cardPictures();
  const width = signal(0);
  const head = signal(0);
  const gold = () => GOLD[L.dark() ? 0 : 1];
  /** Two columns where the longest fits its half: on a phone that is 22 letters, "+10% magic penetration". */
  const two = () => i.stats.length > 1 && (width() >= PHONE || i.stats.every((s) => s.length <= 22));
  return (
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ padding: PAD, gap: 10 }}
      >
        <View onLayout={(e) => head.set(e.bounds.size.height)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Tile name={i.name} size={56} src={i.face ? pictures[0] : undefined} edge={alpha(gold(), 0.6)} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[L.title("size", "700"), { color: L.c().ink, numberOfLines: 2 }]}>{i.name}</Text>
            <If when={i.cost !== undefined}>
              {() => (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Say text={`${i.cost} gold`} bold colour={gold()} lines={1} fixed />
                  <If when={i.sell}>{(sell) => <Say text={`sells for ${sell()}`} quiet lines={1} />}</If>
                </View>
              )}
            </If>
          </View>
        </View>
        <Fold room={320} most={TALLEST - head() - PAD * 2 - 10}>
          <View style={{ gap: 10 }}>
            <If when={i.stats.length > 0}>
              {() => (
                <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 2 }}>
                  <Each of={i.stats} key={(s) => s}>
                    {(s) => (
                      <View style={{ width: two() ? "50%" : "100%", flexDirection: "row", gap: 6 }}>
                        <Say text={statOf(s()).value} bold colour={L.c().success} fixed />
                        <Say text={statOf(s()).name} />
                      </View>
                    )}
                  </Each>
                </View>
              )}
            </If>
            <Each of={i.effects} key={(e, at) => `${at}${e.name}`}>
              {(e) => (
                <Text style={[words(L), { color: L.c().ink }]}>
                  <Text style={[words(L, "700"), { color: gold() }]}>{`${e().name}  `}</Text>
                  <Text>{e().text}</Text>
                </Text>
              )}
            </Each>
            <If when={i.recipe.length > 0}>
              {() => (
                <View style={{ gap: 6, paddingTop: 10, borderTopWidth: 1, borderColor: alpha(L.c().ink, 0.12) }}>
                  <Say text="Built from" quiet />
                  <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6 }}>
                    <Each of={i.recipe} key={(name, at) => `${at}${name}`}>
                      {(name, at) => (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Tile name={name()} size={24} sheet={i.parts} pictures={pictures} index={at()} />
                          <Say text={name()} lines={1} />
                        </View>
                      )}
                    </Each>
                    <If when={i.combine}>{(combine) => <View style={{ height: 24, justifyContent: "center" }}><Say text={`+ ${combine()} gold`} colour={gold()} lines={1} /></View>}</If>
                  </View>
                </View>
              )}
            </If>
            <If when={i.limit}>{(limit) => <Say text={limit()} quiet />}</If>
          </View>
        </Fold>
      </View>
    </View>
  );
}

start(() => <ItemView item={paneProps() as unknown as Item & { face?: boolean }} />);
