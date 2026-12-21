// Scryfall's card in a chat, short: the card's picture on the left, 144 by 200 points (the human, 2026-12-19: "make the card
// picture ~twice as big"); on the right its name with its cost in Scryfall's symbols and its type, then a row of tabs and the
// view that they pick, beside the picture or, on a phone, under it (the human, 2026-12-21: "default is Oracle text, but we
// could also have versions/prices, format legality"):
// - "Oracle", the first: its rules text without its reminder text and with its symbols ({T}, {E}, {G}) drawn in the line, and
//   a creature's power and toughness;
// - "Prices": the printing (its set, number, rarity and year) and its prices on Scryfall the day that it was sent;
// - "Legality": its standing in the seven main formats, each with a mark and a word, never by its colour alone.
// The three views lie in one place, and the hidden ones keep their room: the card is as tall as its tallest view, and no
// shorter than its picture, so it never jumps as a tab changes. A card sent before 1.3 carries no printing, prices or
// legality: it shows the rules text alone, with no tabs. Everything comes in the card's props: the component reaches nothing.
import { Image, signal, Text, View } from "nsh";
import { Tab, Tabs } from "nsh/base";
import { alpha, cardHeight, cardPicture, HOVER, Icon, type IconName, look, paneProps, start } from "moyo/kit";
import type { Card } from "./api";
import { dayWords, FORMATS, type Legality, LEGALITY_WORDS, priceRows, printingLine } from "./facts";
import { symbolOf } from "./symbols";

/** The picture's size, in points: a Magic card's shape, 63 by 88 millimetres. */
const PICTURE = { width: 144, height: 200 };

/**
 * Below this width of the column beside the picture (a phone's), the cost goes under the name, the tabs and their view go under
 * the picture at the card's whole width, and the rules text is a size smaller: a long card then still fits in 480 points.
 */
const NARROW = 260;

/** Below this width of the views, a format's row says "Legal" and "Not legal" by its mark alone: "Banned" and "Restricted" keep their word. */
const ROOMY = 200;

/** The views of a card, in the order of their tabs. */
const VIEWS = ["oracle", "prices", "legality"] as const;
type CardView = (typeof VIEWS)[number];
const VIEW_WORDS: Record<CardView, string> = { oracle: "Oracle", prices: "Prices", legality: "Legality" };

/** The views that a card's props can fill: the rules text always, the others when the card carries their values. */
export const viewsOf = (c: Card): CardView[] => VIEWS.filter((v) => v === "oracle" || (v === "prices" ? !!(c.printing || c.prices) : !!c.legal && Object.keys(c.legal).length > 0));

/** The symbols of a cost, `{1}{U}{U}{U}`, each its own picture; a symbol that Scryfall's list lacks stays as written. */
function Cost(props: { mana: string }) {
  const L = look();
  const symbols = props.mana.match(/\{[^}]+\}/g) ?? [];
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 2, flexShrink: 0, maxWidth: 120 }}>
      <Each of={symbols} key={(s, i) => `${s}${i}`}>
        {(s) => {
          // The picture follows the theme: a black symbol with no round takes the text's colour of the moment.
          const src = () => symbolOf(s().slice(1, -1), L.c().ink);
          return src() ? <Image src={src()!} fadeDuration={0} accessibilityLabel={s()} style={{ width: 17, height: 17 }} /> : <Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>{s()}</Text>;
        }}
      </Each>
    </View>
  );
}

/** The parts of a line of rules text: its words, and each symbol in it, `{T}`, on its own. */
export const partsOf = (line: string): string[] => line.split(/(\{[^}]+\})/).filter((part) => part !== "");

/**
 * A line of rules text with its symbols drawn in the line, as the printed card has them (`{T}, Sacrifice this artifact`): each
 * a little smaller than the text's size, on the middle of its line. A copy of the text gives the symbol as written. A symbol
 * that Scryfall's list lacks stays as written.
 */
function Rules(props: { line: string; step: "under" | "size" }) {
  const L = look();
  const style = () => L.ui(props.step);
  const side = () => Math.round(Number(style().fontSize ?? 15) * 0.95);
  return (
    <Text style={[style(), { color: L.c().ink }]}>
      <Each of={partsOf(props.line)} key={(part, i) => `${i}${part}`}>
        {(part) => {
          const src = () => (/^\{[^}]+\}$/.test(part()) ? symbolOf(part().slice(1, -1), L.c().ink) : undefined);
          return src() ? (
            <Image src={src()!} fadeDuration={0} accessibilityLabel={part()} copyText={part()} style={{ width: side(), height: side(), marginHorizontal: 1, verticalAlign: "middle" }} />
          ) : (
            <Text>{part()}</Text>
          );
        }}
      </Each>
    </Text>
  );
}

/** "Oracle": the rules text, and the power and toughness. */
function Oracle(props: { card: Card; narrow: boolean }) {
  const L = look();
  const c = props.card;
  const lines = (c.text ?? "").split("\n").filter((line) => line !== "");
  return (
    <View style={{ gap: 4 }}>
      <View style={{ gap: 4 }}>
        <Each of={lines} key={(line, i) => `${i}${line}`}>
          {(line) => <Rules line={line()} step={props.narrow ? "under" : "size"} />}
        </Each>
      </View>
      <If when={c.pt}>{(pt) => <Text style={[L.ui("size", "700"), { color: L.c().ink, alignSelf: "flex-end", marginTop: 2 }]}>{pt()}</Text>}</If>
    </View>
  );
}

/** A row of two words: a name on the left, a value on the right, on one baseline. */
function Row(props: { name: string; value: string }) {
  const L = look();
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
      <Text style={[L.ui("under"), { color: L.c().inkQuiet, flex: 1, minWidth: 0, numberOfLines: 1 }]}>{props.name}</Text>
      <Text style={[L.ui("under", "700"), { color: L.c().ink, fontVariant: ["tabular-nums"] }]}>{props.value}</Text>
    </View>
  );
}

/** "Prices": the printing, then each price that Scryfall gave, and the day of the prices. */
function Prices(props: { card: Card }) {
  const L = look();
  const rows = () => (props.card.prices ? priceRows(props.card.prices) : []);
  return (
    <View style={{ gap: 8 }}>
      <If when={props.card.printing}>
        {(p) => (
          <View style={{ gap: 1 }}>
            <Text style={[L.ui("under", "700"), { color: L.c().ink }]}>{p().set}</Text>
            <Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>{printingLine(p())}</Text>
          </View>
        )}
      </If>
      <If when={rows().length > 0} else={<Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>Scryfall gives no price for this printing.</Text>}>
        {() => (
          <View style={{ gap: 8 }}>
            <View style={{ gap: 3 }}>
              <Each of={rows()} key={(row) => row.name}>
                {(row) => <Row name={row().name} value={row().amount} />}
              </Each>
            </View>
            <Text style={[L.ui("under"), { color: L.c().inkFaint }]}>{`Scryfall's prices on ${dayWords(props.card.prices!.on)}.`}</Text>
          </View>
        )}
      </If>
    </View>
  );
}

/** The mark of each standing: its shape says it, and its colour only adds to it. */
const MARKS: Record<Legality, IconName> = { legal: "circle-check", not_legal: "x", banned: "ban", restricted: "triangle-alert" };

/** "Legality": a row for each main format that Scryfall names, with the standing's mark and, where there is room, its word. */
function Legalities(props: { card: Card; roomy: boolean }) {
  const L = look();
  const rows = () => FORMATS.flatMap(([format, name]) => (props.card.legal?.[format] ? [{ name, standing: props.card.legal[format]! }] : []));
  const colour = (s: Legality) => (s === "legal" ? L.c().success : s === "banned" ? L.c().danger : s === "restricted" ? L.c().warning : L.c().inkFaint);
  return (
    <View style={{ gap: 3 }}>
      <Each of={rows()} key={(row) => row.name}>
        {(row) => {
          const s = () => row().standing;
          const quiet = () => s() === "not_legal";
          return (
            <View accessibilityLabel={`${row().name}: ${LEGALITY_WORDS[s()].toLowerCase()}`} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name={MARKS[s()]} size={14} colour={colour(s())} />
              <Text style={[L.ui("under", quiet() ? "400" : "600"), { color: quiet() ? L.c().inkQuiet : L.c().ink, flex: 1, minWidth: 0, numberOfLines: 1 }]}>{row().name}</Text>
              <If when={props.roomy || (s() !== "legal" && s() !== "not_legal")}>
                {() => <Text style={[L.ui("under", quiet() ? "400" : "700"), { color: quiet() ? L.c().inkQuiet : colour(s()) }]}>{LEGALITY_WORDS[s()]}</Text>}
              </If>
            </View>
          );
        }}
      </Each>
    </View>
  );
}

/** The row of tabs over the views: a finger's height under a finger, and a pill around the view shown. */
function ViewTabs(props: { views: CardView[]; shown: CardView; onPick: (view: CardView) => void }) {
  const L = look();
  return (
    <Tabs accessibilityLabel="The card's views" orientation="horizontal" style={{ flexDirection: "row", gap: 6, alignSelf: "flex-start" }}>
      <Each of={props.views} key={(v) => v}>
        {(v) => {
          const on = () => props.shown === v();
          return (
            <Tab
              selected={on()}
              onPress={() => props.onPick(v())}
              hoverStyle={{ backgroundColor: on() ? alpha(L.c().accent, 0.22) : alpha(L.c().ink, HOVER) }}
              style={{
                borderRadius: 999,
                paddingHorizontal: L.finger ? 14 : 10,
                paddingVertical: 4,
                minHeight: L.finger ? 44 : 28,
                justifyContent: "center",
                cursor: "pointer",
                borderWidth: 1,
                borderColor: on() ? alpha(L.c().accent, 0.5) : L.c().hairline,
                backgroundColor: on() ? alpha(L.c().accent, 0.16) : "transparent",
              }}
            >
              <Text style={[L.ui("under", on() ? "700" : "500"), { color: on() ? L.c().ink : L.c().inkQuiet, numberOfLines: 1 }]}>{VIEW_WORDS[v()]}</Text>
            </Tab>
          );
        }}
      </Each>
    </Tabs>
  );
}

function ScryfallCard(props: { card: Card }) {
  const L = look();
  const c = props.card;
  const picture = cardPicture();
  const views = viewsOf(c);
  const shown = signal<CardView>("oracle");
  const width = signal(0);
  const body = signal(0);
  /** A phone's card: the column beside the picture would be narrower than `NARROW`, so the views go under the picture, at the card's whole width. */
  const narrow = () => width() > 0 && width() - 24 - (picture ? PICTURE.width + 12 : 0) < NARROW;
  const roomy = () => body() === 0 || body() >= ROOMY;
  /** Each view in the one cell of a grid, so that the cell is as tall as the tallest; the hidden ones keep their room, and are not seen, pressed or read. */
  const place = (v: CardView) => ({ gridRow: "1", gridColumn: "1", visibility: shown() === v ? ("visible" as const) : ("hidden" as const) });
  /** The tabs, then the view that they show: beside the picture on a wide card, under it on a narrow one. */
  const viewed = () => (
    <View style={{ gap: 8 }}>
      <If when={views.length > 1}>{() => <ViewTabs views={views} shown={shown()} onPick={(v) => shown.set(v)} />}</If>
      <View onLayout={(e) => body.set(e.bounds.size.width)} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)" }}>
        <View accessibilityElementsHidden={shown() !== "oracle"} style={place("oracle")}>
          <Oracle card={c} narrow={narrow()} />
        </View>
        <If when={views.includes("prices")}>
          {() => (
            <View accessibilityElementsHidden={shown() !== "prices"} style={place("prices")}>
              <Prices card={c} />
            </View>
          )}
        </If>
        <If when={views.includes("legality")}>
          {() => (
            <View accessibilityElementsHidden={shown() !== "legality"} style={place("legality")}>
              <Legalities card={c} roomy={roomy()} />
            </View>
          )}
        </If>
      </View>
    </View>
  );
  return (
    // The engine stretches its first view to the frame: the one inside it has the height of what it holds.
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ padding: 12, gap: 10 }}
      >
        <View style={{ flexDirection: "row", gap: 12, minHeight: picture ? PICTURE.height : undefined }}>
          <If when={picture}>
            {(src) => <Image src={src()} fadeDuration={0} accessibilityElementsHidden style={{ ...PICTURE, borderRadius: 7, alignSelf: "flex-start", objectFit: "cover" }} />}
          </If>
          <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: narrow() ? "column" : "row", alignItems: "flex-start", gap: narrow() ? 4 : 8 }}>
                <Text style={[L.ui("size", "700"), { color: L.c().ink, flex: narrow() ? undefined : 1 }]}>{c.name}</Text>
                <Cost mana={c.mana ?? ""} />
              </View>
              <Text style={[L.ui("under", "600"), { color: L.c().inkQuiet }]}>{c.type}</Text>
            </View>
            <If when={!narrow()}>{() => viewed()}</If>
          </View>
        </View>
        <If when={narrow()}>{() => viewed()}</If>
      </View>
    </View>
  );
}

start(() => <ScryfallCard card={paneProps() as unknown as Card} />);
