// A Magic card's numbers in draft, drawn as Scryfall's card is: its picture on the left, and beside it its name, its cost and
// three tabs. The numbers come first and the rules text last:
// - "Data": its win rate when drawn, its place among the set's cards, and the numbers that drafters read;
// - "Decks": that win rate in the decks of each colour pair, those that play the card's colour apart from those that splash it;
// - "Text": its type and its rules text.
// Under them a switch counts the games of all players, or of the high ranks alone, for every tab. On a computer the views stand
// beside the picture, as tall as it, and "Show more" opens one that is taller. On a phone the tabs stand over all of it, and
// "Decks" and "Text" take the picture's place. The card reaches nothing: all is in its props.
import { Image, signal, Text, View } from "nsh";
import { alpha, cardHeight, cardPicture, look, paneProps, start } from "moyo/kit";
import { ColorChart, farthest, FIGURES, Fold, Foot, heightOf, large, Symbols, symbolsWidth, ViewTabs, words } from "./parts";
import { type CardNumbers, type CardStats, percent, placeWords, points, type Rank } from "./stats";
import { symbolOf } from "./symbols";

/** The picture on a computer, and the widest on a phone, whose column of words keeps 188 points. */
const PICTURE = 180;
const PHONE_PICTURE = 142;
const PHONE = 400;
const COLUMN = 188;
const TALLEST = 480;
/** From this width of the card, the two lists of "Decks" stand side by side. */
const WIDE = 620;
/** The switch of the ranks and the source under the views, with the gap over them: two lines and the switch on a phone. */
const FOOT = 52;
const PHONE_FOOT = 88;

export const pictureWidth = (width: number): number => (width > 0 && width < PHONE ? Math.max(90, Math.min(PHONE_PICTURE, Math.floor(width - 36 - COLUMN))) : PICTURE);

const VIEWS = ["data", "decks", "text"] as const;
type CardView = (typeof VIEWS)[number];
const NAMES: Record<CardView, string> = { data: "Data", decks: "Decks", text: "Text" };

/** Whose games a sentence is about. */
const PLAYERS: Record<Rank, string> = { all: "", high: " by diamond and mythic players", mythic: " by mythic players" };
const drawsWords = (n: number): string => `${n.toLocaleString("en-US")} ${n === 1 ? "draw" : "draws"}`;

/** The numbers under the first one, in the order that drafters read them; one with too few games is left out. */
export const numbersOf = (s: CardNumbers): { name: string; value: string }[] =>
  [
    { name: "Opening hand", value: s.oh === undefined ? "" : percent(s.oh) },
    { name: "In the deck", value: s.gp === undefined ? "" : percent(s.gp) },
    { name: "If drawn", value: s.iwd === undefined ? "" : points(s.iwd) },
    { name: "Taken at pick", value: s.ata === undefined ? "" : s.ata.toFixed(1) },
    { name: "Last seen at", value: s.alsa === undefined ? "" : s.alsa.toFixed(1) },
  ].filter((n) => n.value !== "");

const SHAPE = 24;

/** How the set's cards spread by win rate, with this card's column in the accent's colour. */
function Shape(props: { shape: number[]; column: number }) {
  const L = look();
  const most = Math.max(...props.shape);
  return (
    <View accessibilityElementsHidden style={{ flexDirection: "row", alignItems: "flex-end", gap: 1, height: SHAPE, flex: 1 }}>
      <Each of={props.shape} key={(_, i) => `${i}`}>
        {(n, i) => {
          const mine = () => i() === props.column;
          return <View style={{ flex: 1, height: mine() ? SHAPE : Math.max(2, (n() / most) * SHAPE), borderRadius: 1, backgroundColor: mine() ? L.c().accent : alpha(L.c().ink, 0.2) }} />;
        }}
      </Each>
    </View>
  );
}

/** The first number, its place in the set, and the other numbers under them. */
function Data(props: { card: CardNumbers; rank: Rank }) {
  const L = look();
  const s = () => props.card;
  return (
    <View style={{ gap: 5 }}>
      <If when={s().gih} else={<Text style={[words(L), { color: L.c().inkQuiet }]}>{`Only ${drawsWords(s().draws)}${PLAYERS[props.rank]}: too few for a win rate.`}</Text>}>
        {(gih) => (
          <View style={{ gap: 3 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text style={[large(L), FIGURES, { color: L.c().ink }]}>{percent(gih())}</Text>
              <If when={s().shape}>{(shape) => <Shape shape={shape()} column={s().column ?? 0} />}</If>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 8 }}>
              <Text style={[words(L), { color: L.c().inkQuiet }]}>{`wins in ${drawsWords(s().draws)}`}</Text>
              <If when={s().place}>{(place) => <Text style={[words(L, "600"), { color: L.c().accent }]}>{`${placeWords(place())} of ${s().of}`}</Text>}</If>
            </View>
          </View>
        )}
      </If>
      <View>
        <Each of={numbersOf(s())} key={(n) => n.name}>
          {(n) => (
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
              <Text style={[words(L), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{n().name}</Text>
              <Text style={[words(L, "600"), FIGURES, { color: L.c().ink }]}>{n().value}</Text>
            </View>
          )}
        </Each>
      </View>
    </View>
  );
}

/** The win rate when drawn in the decks of each colour pair: first those that pay for the card with their main colours, then those that splash it. */
function Decks(props: { card: CardNumbers; rank: Rank; two: boolean }) {
  const L = look();
  const parts = () => [
    { name: "Main color", rows: props.card.pairs.filter((r) => !r.splash) },
    { name: "Splashed", rows: props.card.pairs.filter((r) => r.splash) },
  ].filter((p) => p.rows.length > 0);
  const quiet = () => [words(L), { color: L.c().inkQuiet }];
  return (
    <If
      when={props.card.gih !== undefined && parts().length > 0}
      else={<Text style={quiet()}>{`Only ${drawsWords(props.card.draws)}${PLAYERS[props.rank]}: too few to compare its decks.`}</Text>}
    >
      {() => (
        <View style={{ gap: 6 }}>
          <Text style={quiet()}>{`Win rate by deck, against ${percent(props.card.gih!)} overall`}</Text>
          <View style={{ flexDirection: props.two ? "row" : "column", gap: props.two ? 20 : 6 }}>
            <Each of={parts()} key={(p) => p.name}>
              {(p) => (
                <View style={{ flex: props.two ? 1 : undefined, minWidth: 0, gap: 3 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={[words(L, "600"), { color: L.c().ink }]}>{p().name}</Text>
                    <Text style={quiet()}>Draws</Text>
                  </View>
                  <ColorChart rows={p().rows} average={props.card.gih!} narrow={false} note={50} most={farthest(props.card.pairs, props.card.gih!)} symbols={props.two ? undefined : symbolsWidth(props.card.pairs)} />
                </View>
              )}
            </Each>
          </View>
        </View>
      )}
    </If>
  );
}

function Rules(props: { card: CardStats }) {
  const L = look();
  const side = () => Math.round(Number(words(L).fontSize ?? 15) * 0.95);
  return (
    <View style={{ gap: 8 }}>
      <Text style={[words(L, "600"), { color: L.c().inkQuiet }]}>{props.card.type}</Text>
      <Each of={props.card.text.split("\n").filter((l) => l !== "")} key={(l, i) => `${i}${l}`}>
        {(l) => (
          <Text style={[words(L), { color: L.c().ink }]}>
            <Each of={l().split(/(\{[^}]+\})/).filter((p) => p !== "")} key={(p, i) => `${i}${p}`}>
              {(p) => {
                const src = () => (/^\{[^}]+\}$/.test(p()) ? symbolOf(p().slice(1, -1), L.c().ink) : undefined);
                return src() ? <Image src={src()!} fadeDuration={0} accessibilityLabel={p()} copyText={p()} style={{ width: side(), height: side(), marginHorizontal: 1, verticalAlign: "middle" }} /> : <Text>{p()}</Text>;
              }}
            </Each>
          </Text>
        )}
      </Each>
      <If when={props.card.pt}>{(pt) => <Text style={[words(L, "700"), { color: L.c().ink, alignSelf: "flex-end" }]}>{pt()}</Text>}</If>
    </View>
  );
}

function Card(props: { card: CardStats }) {
  const L = look();
  const c = props.card;
  const picture = cardPicture();
  const views = VIEWS.filter((v) => v === "data" || (v === "decks" ? c.ranks.all.gih !== undefined && c.ranks.all.pairs.length > 1 : c.type !== ""));
  const shown = signal<CardView>("data");
  const rank = signal<Rank>("all");
  const numbers = () => c.ranks[rank()] ?? c.ranks.all;
  const width = signal(0);
  const top = signal(0);
  const narrow = () => width() > 0 && width() < PHONE;
  const picW = () => pictureWidth(width());
  const gap = 8;
  /** The room of a view: what the picture leaves on a computer, so that a tab never moves the chat there, and on a phone all that the tallest card has. */
  const room = () => (narrow() ? most() : Math.max(80, heightOf(picW()) - top() - gap));
  const most = () => TALLEST - 24 - top() - gap - (narrow() ? PHONE_FOOT : FOOT);
  const Head = () => (
    <View onLayout={(e) => top.set(e.bounds.size.height)} style={{ gap }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 8, rowGap: 2 }}>
        <Text style={[words(L, "700"), { color: L.c().ink, flexShrink: 1 }]}>{c.name}</Text>
        <Symbols mana={c.mana} />
      </View>
      <If when={views.length > 1}>{() => <ViewTabs views={views} names={NAMES} shown={shown()} onPick={(v) => shown.set(v)} narrow={narrow()} />}</If>
    </View>
  );
  const Picture = () => (
    <If when={picture}>
      {(src) => <Image src={src()} fadeDuration={0} accessibilityElementsHidden style={{ width: picW(), height: heightOf(picW()), borderRadius: Math.round(picW() * 0.06), alignSelf: "flex-start", objectFit: "cover" }} />}
    </If>
  );
  /** "Decks" and "Text", which may be longer than the room. */
  const Long = () => (
    <Fold room={room()} most={most()} cut={narrow() ? 220 : undefined} fits={narrow()}>
      <If when={shown() === "decks"} else={<Rules card={c} />}>
        {() => <Decks card={numbers()} rank={rank()} two={width() >= WIDE} />}
      </If>
    </Fold>
  );
  return (
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ gap, padding: 12 }}
      >
        <If
          when={narrow()}
          else={
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Picture />
              <View style={{ flex: 1, minWidth: 0, gap }}>
                <Head />
                <If when={shown() === "data"} else={<Long />}>
                  {() => (
                    <Fold room={room()} most={most()}>
                      <Data card={numbers()} rank={rank()} />
                    </Fold>
                  )}
                </If>
              </View>
            </View>
          }
        >
          {() => (
            <View style={{ gap }}>
              <Head />
              <If when={shown() === "data"} else={<Long />}>
                {() => (
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <Picture />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Data card={numbers()} rank={rank()} />
                    </View>
                  </View>
                )}
              </If>
            </View>
          )}
        </If>
        <Foot of={c} shown={rank()} onPick={(r) => rank.set(r)} narrow={narrow()} />
      </View>
    </View>
  );
}

start(() => <Card card={paneProps() as unknown as CardStats} />);
