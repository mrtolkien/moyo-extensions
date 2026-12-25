// One pick of a draft on 17Lands, in three tabs:
// - "Pack": the pictures of the pack's cards, as large as the card has room for, with a frame around the one taken;
// - "List": their names and costs, the one taken marked;
// - "Before": the names and costs of the cards taken before this pick.
// It carries the names, about 2 KB, and one small picture for each card of the pack, about 9 KB each (`pictures.ts`).
import { signal, Text, View } from "nsh";
import { cardHeight, cardPictures, look, paneProps, start } from "moyo/kit";
import { CardLine, CardPicture, Columns, Fold, heightOf, ViewTabs, words } from "./parts";
import type { PickSeen } from "./stats";

const PHONE = 400;
const TALLEST = 480;
/** How tall a list too long for the card is before "Show more". */
const SHORT = 280;
/** Room for the frame around a card that was taken. */
const GAP = 8;
const FRAME = 3;
/** The widest that a picture of 146 pixels is drawn. */
const WIDEST = 146;

const VIEWS = ["pack", "list", "before"] as const;
type PickView = (typeof VIEWS)[number];

/** How wide each of `cards` is, so that all of them fit in `width` by `height` points and are as large as they can be, and how many stand in a row: the fewest at that size. */
export function gridOf(cards: number, width: number, height: number): { card: number; row: number } {
  const fit = (row: number) => {
    const rows = Math.ceil(cards / row);
    return Math.floor(Math.min((width - (row - 1) * GAP) / row, (((height - (rows - 1) * GAP) / rows) * 63) / 88));
  };
  const sizes = Array.from({ length: Math.max(1, cards) }, (_, i) => Math.min(WIDEST, fit(i + 1)));
  const card = Math.max(...sizes);
  return { card, row: sizes.indexOf(card) + 1 };
}

function PickCard(props: { pick: PickSeen }) {
  const L = look();
  const p = props.pick;
  const files = cardPictures();
  const views = VIEWS.filter((v) => (v === "pack" ? files.length > 0 : v === "list" || p.before.length > 0));
  const shown = signal<PickView>(views[0]!);
  const names: Record<PickView, string> = { pack: "Pack", list: "List", before: `Before · ${p.before.length}` };
  const width = signal(0);
  const top = signal(0);
  const phone = () => width() > 0 && width() < PHONE;
  const most = () => TALLEST - 24 - top() - 8;
  const grid = () => gridOf(p.seen.length, width() - 24 - 2 * FRAME, most() - 2 * FRAME);
  return (
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ padding: 12, gap: 8 }}
      >
        <View onLayout={(e) => top.set(e.bounds.size.height)} style={{ flexDirection: phone() ? "column" : "row", alignItems: phone() ? "stretch" : "center", justifyContent: "space-between", gap: 8 }}>
          <View style={{ flexShrink: 1 }}>
            <Text style={[words(L, "700"), { color: L.c().ink }]}>{`Pack ${p.pack}, pick ${p.pick}`}</Text>
            <Text style={[words(L), { color: L.c().inkQuiet }]}>{`${p.set} draft on 17Lands`}</Text>
          </View>
          <If when={views.length > 1}>{() => <ViewTabs label="The pick's views" views={views} names={names} shown={shown()} onPick={(v) => shown.set(v)} narrow={false} />}</If>
        </View>
        <If when={width() > 0 && top() > 0}>
          {() => (
            <If
              when={shown() === "pack"}
              else={
                <Fold room={most()} most={most()} cut={SHORT} fits>
                  <If
                    when={shown() === "list"}
                    else={
                      <Columns of={p.before} parts={phone() ? 1 : 2}>
                        {(c) => <CardLine card={c} />}
                      </Columns>
                    }
                  >
                    {() => (
                      <Columns of={p.seen.map((card, at) => ({ card, taken: p.took.includes(at) }))} parts={phone() ? 1 : 2}>
                        {(c) => <CardLine card={c.card} taken={c.taken} />}
                      </Columns>
                    )}
                  </If>
                </Fold>
              }
            >
              {() => (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP, padding: FRAME, alignSelf: "center", width: grid().row * (grid().card + GAP) - GAP + 2 * FRAME }}>
                  <Each of={p.seen} key={(_, i) => `${i}`}>
                    {(c, i) => (
                      <View accessibilityLabel={p.took.includes(i()) ? `${c().n}, taken` : undefined}>
                        <CardPicture files={files} card={c()} width={grid().card} />
                        <If when={p.took.includes(i())}>
                          {() => <View style={{ position: "absolute", top: -FRAME, bottom: -FRAME, left: -FRAME, right: -FRAME, borderWidth: FRAME, borderColor: L.c().success, borderRadius: Math.round(grid().card * 0.055) + FRAME, height: heightOf(grid().card) + 2 * FRAME }} />}
                        </If>
                      </View>
                    )}
                  </Each>
                </View>
              )}
            </If>
          )}
        </If>
      </View>
    </View>
  );
}

start(() => <PickCard pick={paneProps() as unknown as PickSeen} />);
