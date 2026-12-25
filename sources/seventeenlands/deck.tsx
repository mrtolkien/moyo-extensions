// The deck of a draft on 17Lands, as the site draws it: its result and its colours, and the pictures of its cards in piles by
// cost, each card under the title of the one before it, the lands last. A card under the pointer shows large beside its
// pile, and on a phone a pressed one does. The button under the piles shows the names and costs of the sideboard.
// It carries the names and one small picture for each played card, about 9 KB each (`pictures.ts`), and never the whole draft.
import { platform, Scroll, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { alpha, cardHeight, cardPictures, HOVER, Icon, look, paneProps, start } from "moyo/kit";
import { CardLine, CardPicture, Columns, FIGURES, heightOf, large, manaOf, Symbols, words } from "./parts";
import { besideOf, type Counted, dayWords, type Deck, EDGE, formatWords, valueOf } from "./stats";

const PHONE = 400;
const TALLEST = 480;
const GAP = 6;
/** The widest that a picture of 146 pixels is drawn. */
const WIDEST = 130;
/** The least width of a card in a deck of many long piles. */
const LEAST = 40;
/** The most room between two piles that are narrower than their part of the row. */
const APART = 14;
const BETWEEN = 8;
/** How tall the count of a card is, over its title. */
const COUNT = 15;
/** The part of a card that its title takes, which the next card of the pile leaves in sight. */
const TITLE = 0.17;

/** The widest that the card under the pointer shows. */
const LARGE = 200;
/** The button under the piles, and the least room that the sideboard takes there: with less, it takes the place of the piles. */
const BUTTON = 28;
const ROOM = 90;

export type Pile = { name: string; cards: Counted[] };

/** The cards by cost, the free ones with those of 1 and the dear ones together, and the lands last. */
export function pilesOf(cards: Counted[]): Pile[] {
  const cost = (c: Counted) => (c.land ? 7 : Math.min(6, Math.max(1, valueOf(c.m))));
  return Array.from({ length: 7 }, (_, i) => ({ name: i === 6 ? "Lands" : i === 5 ? "6+" : `${i + 1}`, cards: cards.filter((c) => cost(c) === i + 1) })).filter((p) => p.cards.length > 0);
}

const tallOf = (cards: number, width: number): number => heightOf(width) + Math.round(width * TITLE) * (cards - 1);

/**
 * How many piles stand in a row, and how wide each is, so that the piles of `counts` cards fit in `width` by `height` points and
 * are as wide as they can be: all in one row on a computer, and in two on a phone.
 */
export function layoutOf(counts: number[], width: number, height: number): { row: number; card: number } {
  const tall = (row: number, card: number) => {
    let sum = -BETWEEN;
    for (let i = 0; i < counts.length; i += row) sum += BETWEEN + tallOf(Math.max(...counts.slice(i, i + row)), card);
    return sum;
  };
  let best = { row: 1, card: 0 };
  for (let row = counts.length; row >= Math.min(3, counts.length); row -= 1) {
    let card = Math.min(WIDEST, Math.floor((width - (row - 1) * GAP) / row));
    while (card > LEAST && tall(row, card) > height) card -= 1;
    if (card > best.card) best = { row, card };
  }
  return best;
}

/** A card under the pointer, the left and right edges of its pile, and the middle of its title. */
type Over = { card: Counted; left: number; right: number; y: number };

function PileOf(props: { pile: Pile; width: number; files: readonly string[]; onOver: (over: Pick<Over, "card" | "y"> | undefined, card: Counted) => void }) {
  const L = look();
  const step = () => Math.round(props.width * TITLE);
  const total = () => props.pile.cards.reduce((sum, c) => sum + c.count, 0);
  return (
    <View accessibilityLabel={`${props.pile.name === "Lands" ? "Lands" : `Cost ${props.pile.name}`}, ${total()}`} style={{ width: props.width, height: tallOf(props.pile.cards.length, props.width) }}>
      <Each of={props.pile.cards} key={(c) => c.n}>
        {(c, i) => {
          const over = () => ({ card: c(), y: (i() + 0.5) * step() });
          return (
            <View
              onMouseEnter={() => !L.finger && props.onOver(over(), c())}
              onMouseLeave={() => !L.finger && props.onOver(undefined, c())}
              onPress={L.finger ? () => props.onOver(over(), c()) : undefined}
              style={{ position: "absolute", top: i() * step(), left: 0 }}
            >
              <CardPicture files={props.files} card={c()} width={props.width} />
            </View>
          );
        }}
      </Each>
      {/* Over all the cards, so that the next one of the pile never covers a count. */}
      <Each of={props.pile.cards} key={(c) => c.n}>
        {(c, i) => (
          <If when={c().count > 1}>
            {() => (
              <View accessibilityLabel={`${c().count} copies`} style={{ pointerEvents: "none", position: "absolute", top: i() * step() + Math.round((step() - COUNT) / 2) + 1, right: 1, height: COUNT, minWidth: 24, paddingHorizontal: 4, borderRadius: 5, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.85)" }}>
                <Text style={[words(L, "700", COUNT), FIGURES, { color: "#fff" }]}>{`×${c().count}`}</Text>
              </View>
            )}
          </If>
        )}
      </Each>
    </View>
  );
}

/** The piles, side by side. */
function Piles(props: { piles: Pile[]; width: number; height: number; files: readonly string[]; onOver: (over: Over | undefined, card: Counted) => void }) {
  const size = () => layoutOf(props.piles.map((p) => p.cards.length), props.width, props.height);
  const apart = () => Math.min(APART, Math.max(GAP, Math.floor((props.width - size().row * size().card) / Math.max(1, size().row - 1))));
  const wide = () => size().row * (size().card + apart()) - apart();
  /** The edges of the pile `i`, and the top of its row. */
  const placeOf = (i: number) => {
    const { row, card } = size();
    let top = 0;
    for (let from = 0; from + row <= i; from += row) top += BETWEEN + tallOf(Math.max(...props.piles.slice(from, from + row).map((p) => p.cards.length)), card);
    const left = (props.width - wide()) / 2 + (i % row) * (card + apart());
    return { left, right: left + card, top };
  };
  return (
    <View style={{ alignSelf: "center", width: wide(), flexDirection: "row", flexWrap: "wrap", columnGap: apart(), rowGap: BETWEEN }}>
      <Each of={props.piles} key={(p) => p.name}>
        {(p, i) => (
          <PileOf
            pile={p()}
            width={size().card}
            files={props.files}
            onOver={(over, card) => {
              const { left, right, top } = placeOf(i());
              props.onOver(over && { card, left, right, y: top + over.y }, card);
            }}
          />
        )}
      </Each>
    </View>
  );
}

/** How many columns the sideboard has under the piles, and the size of a mana symbol there with the gap after it. */
const COLUMNS = 3;
const SYMBOL = 14;
/** The names there are a little smaller than a message: at its size, the three longest names of a sideboard do not fit beside each other. */
const SMALLER = 0.9;

/** The sideboard under the piles, downwards by cost: the costs of a column end on one line and its names start on one, and each column is as wide as its longest name asks. */
function SideColumns(props: { cards: Counted[] }) {
  const L = look();
  const size = words(L, undefined, 18);
  const name = { ...size, fontSize: Number(size.fontSize ?? 15) * SMALLER };
  const long = Math.ceil(props.cards.length / COLUMNS);
  const columns = Array.from({ length: COLUMNS }, (_, i) => props.cards.slice(i * long, (i + 1) * long)).filter((c) => c.length > 0);
  const symbols = (c: Counted) => (c.m.match(/\{[^}]+\}/g) ?? []).length;
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", columnGap: 14 }}>
      <Each of={columns} key={(_, i) => `${i}`}>
        {(column) => {
          const costs = Math.max(1, ...column().map(symbols)) * (SYMBOL + 2);
          return (
            <View style={{ flexShrink: 1, minWidth: 0 }}>
              <Each of={column()} key={(c) => c.n}>
                {(c) => (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <View style={{ width: costs, alignItems: "flex-end" }}>
                      <Symbols mana={c().m} size={SYMBOL} />
                    </View>
                    <Text style={[name, { color: L.c().ink, flexShrink: 1, minWidth: 0, numberOfLines: 1 }]}>{c().count > 1 ? `${c().count} ${c().n}` : c().n}</Text>
                  </View>
                )}
              </Each>
            </View>
          );
        }}
      </Each>
    </View>
  );
}

function DeckCard(props: { deck: Deck }) {
  const L = look();
  const d = props.deck;
  const files = cardPictures();
  const piles = pilesOf(d.cards);
  const width = signal(0);
  const height = signal(0);
  const top = signal(0);
  const deckTall = signal(0);
  const over = signal<Over | undefined>(undefined);
  const side = signal(false);
  const main = d.colors.replace(/[^A-Z]/g, "");
  const splash = d.colors.replace(/[^a-z]/g, "");
  const ahead = d.won > d.lost;
  const wide = () => width() >= PHONE;
  const sideCount = d.side.reduce((n, c) => n + c.count, 0);
  /** What the piles and the sideboard have, of the tallest card that a chat takes. */
  const room = () => TALLEST - 24 - top() - 8 - (d.side.length > 0 ? BUTTON + 8 : 0);
  const under = () => room() - deckTall() - 8;
  /** The sideboard stands under the piles where it has room, and in their place on a phone. */
  const instead = () => side() && under() < ROOM;
  const sideTall = signal(0);
  const sideRoom = () => (instead() ? room() : under());
  const largeWide = () => Math.min(LARGE, Math.floor(((height() - 2 * EDGE) * 63) / 88));
  const between = (at: number, most: number) => Math.max(EDGE, Math.min(at, most - EDGE));
  const spare = ((platform.os === "android" ? 48 : 44) - BUTTON) / 2;
  return (
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          height.set(e.bounds.size.height);
          cardHeight(e.bounds.size.height);
        }}
        style={{ padding: 12, gap: 8 }}
      >
        <View onLayout={(e) => top.set(e.bounds.size.height)} style={{ flexDirection: "row", alignItems: "center", gap: wide() ? 12 : 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[words(L, "700"), { color: L.c().ink, numberOfLines: 1 }]}>{`${d.set} ${formatWords(d.format)}`}</Text>
            <Text style={[words(L), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{[d.day ? dayWords(d.day) : "", "17Lands"].filter((p) => p !== "").join(" · ")}</Text>
          </View>
          <View style={{ alignItems: "flex-end", gap: 3 }}>
            <Symbols mana={manaOf(main)} />
            <If when={splash !== ""}>{() => <Symbols mana={manaOf(splash)} size={12} label={`Splash of ${splash.toUpperCase()}`} />}</If>
          </View>
          <View accessibilityLabel={`${d.won} won, ${d.lost} lost`} style={{ paddingHorizontal: wide() ? 12 : 8, paddingVertical: 6, borderRadius: 10, backgroundColor: alpha(ahead ? L.c().success : L.c().ink, ahead ? 0.16 : 0.07) }}>
            <Text style={[large(L), FIGURES, { color: ahead ? L.c().success : L.c().ink }]}>{`${d.won}–${d.lost}`}</Text>
          </View>
        </View>
        <If when={width() > 0 && top() > 0 && !instead()}>
          {() => (
            <View onLayout={(e) => deckTall.set(e.bounds.size.height)}>
              <Piles
                piles={piles}
                width={width() - 24}
                height={room()}
                files={files}
                onOver={(now, card) => {
                  // The pointer enters the next card before or after it leaves this one.
                  if (now) over.set(now);
                  else if (over()?.card.n === card.n) over.set(undefined);
                }}
              />
            </View>
          )}
        </If>
        <If when={d.side.length > 0}>
          {() => (
            <Button
              accessibilityLabel={side() ? "Hide the sideboard" : "Show the sideboard"}
              accessibilityState={{ expanded: side() }}
              onPress={() => side.set(!side())}
              hitSlop={L.finger ? { top: spare, bottom: spare } : undefined}
              hoverStyle={{ backgroundColor: alpha(L.c().ink, HOVER + 0.07) }}
              style={{ height: BUTTON, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 7, backgroundColor: alpha(L.c().ink, 0.07), cursor: "pointer" }}
            >
              <Text style={[words(L, "600"), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{instead() ? "Back to the deck" : `Sideboard · ${sideCount}`}</Text>
              <Icon name={side() ? "chevron-up" : "chevron-down"} size={14} colour={L.c().inkQuiet} />
            </Button>
          )}
        </If>
        <If when={side()}>
          {() => (
            <Scroll scrollable={sideTall() > sideRoom()} style={{ height: sideTall() > 0 ? Math.min(sideTall(), sideRoom()) : undefined }}>
              <View onLayout={(e) => sideTall.set(e.bounds.size.height)}>
                <If
                  when={wide()}
                  else={
                    <Columns of={d.side} parts={1}>
                      {(c) => <CardLine close card={c} count={c.count} />}
                    </Columns>
                  }
                >
                  {() => (
                    <SideColumns cards={d.side} />
                  )}
                </If>
              </View>
            </Scroll>
          )}
        </If>
      </View>
      <If when={over()}>
        {(o) => {
          const w = largeWide();
          return (
            <View
              accessibilityElementsHidden
              onPress={L.finger ? () => over.set(undefined) : undefined}
              style={{ pointerEvents: L.finger ? "auto" : "none", position: "absolute", left: besideOf({ left: 12 + o().left, right: 12 + o().right }, w, width()), top: between(12 + top() + 8 + o().y - heightOf(w) / 3, height() - heightOf(w)), borderRadius: Math.round(w * 0.055), boxShadow: "0 6px 24px rgba(0,0,0,0.6)" }}
            >
              <CardPicture files={files} card={o().card} width={w} />
            </View>
          );
        }}
      </If>
    </View>
  );
}

start(() => <DeckCard deck={paneProps() as unknown as Deck} />);
