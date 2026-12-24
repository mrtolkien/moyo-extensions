// Scryfall's card in a chat, the picture first (the human, 2026-12-24: "more visual, card-first, and has really only the core
// info, with a 'show more' action on it"): the card's picture on the left, and on its right, at every width, its name with its
// cost in Scryfall's symbols, a row of tabs that always shows, and the view that they pick:
// - "Oracle", the first: its type, then its rules text without its reminder text and with its symbols ({T}, {E}, {G}) drawn in
//   the line, and a creature's power and toughness;
// - "Versions": the printing that was sent (its set, its code in a pill of its rarity's colour as Magic colours a set's symbol,
//   its number and its year) with its prices on Scryfall the day that it was sent, then the other sets that the card was
//   printed in, newest first, each with its code, its year and its lowest price;
// - "Legality": its standing in the seven main formats, each with a mark and a word, never by its colour alone.
// The component is as tall as its picture, whatever the tab ("the component should be as tall as the card's image"). A view
// taller than its room there is cut, its foot faded, with "Show more" on it: a press makes the card as tall as the view, up to
// Moyo's 480 points, where a taller one scrolls, and "Show less" takes it back. The tabs are the system's segmented control on
// an iPhone where its words fit, and NSH's `Tabs` in Moyo's look elsewhere. A card sent by an earlier version carries none of
// these values: it shows the rules text alone, with no tabs. Everything comes in the card's props: the component reaches nothing.
import { Image, type JSX, nativeModule, platform, Scroll, signal, Text, View } from "nsh";
import { Button, Tab, Tabs } from "nsh/base";
import type * as Controls from "nsh-system-controls";
import { alpha, cardHeight, cardPicture, HOVER, Icon, type IconName, look, paneProps, start } from "moyo/kit";
import type { Card } from "./api";
import { dayWords, FORMATS, type Legality, LEGALITY_WORDS, type Printing, priceRows, rarityWords, type Version } from "./facts";
import { symbolOf } from "./symbols";

/** The picture's largest size, in points: a Magic card's shape, 63 by 88 millimetres. */
const PICTURE = { width: 180, height: 252 };

/** The narrowest picture, and the widest of a phone's card, which keeps `PHONE_COLUMN` points for its three tabs beside it. */
const SMALLEST_PICTURE = 100;
const PHONE_PICTURE = 150;
const PHONE_COLUMN = 166;

/** Under this width a card is a phone's: in a chat of an iPhone of 402 points it is 329 points wide, and 480 on a computer. */
const PHONE = 400;

/** Below this width of the column of words (a phone's), the cost goes under the name, and the rules text is a size smaller. */
const NARROW = 260;

/**
 * The foot of a view that scrolls fades over 28 points, so that the rest shows there is more. The catalog builds with the
 * types of NSH 0.9.0, which do not name `fadingEdgeLength` yet; the app's NSH draws it. Written plainly once the catalog
 * builds with NSH 0.10.
 */
const FADE: object = { fadingEdgeLength: { end: 28 } };

/**
 * The sizes of the Oracle view, `[font size, line height]` at Moyo's default text size: smaller than Moyo's own steps, so that
 * a card with as much text as Cryptic Command fits beside its picture on a computer (the human, 2026-12-24).
 */
const RULES = [13.5, 17] as const;
const NARROW_RULES = [12.5, 16] as const;
const TYPE_LINE = [12, 16] as const;

/** The room between two paragraphs of rules, clearly more than between the lines of one ("This is hard to read", the human, 2026-12-24). */
const PARAGRAPH = 6;

/** Moyo's `under` style at another size: it keeps the device's own scale, which `under` carries over its 13 points. */
function sized<S extends { fontSize?: unknown }>(under: S, [size, line]: readonly [number, number]) {
  const scale = Number(under.fontSize ?? 13) / 13;
  return { ...under, fontSize: size * scale, lineHeight: line * scale };
}

/** The tallest card, in points: Moyo draws no taller one. */
const TALLEST = 480;

/** Below this width of the views, a format's row says "Legal" and "Not legal" by its mark alone: "Banned" and "Restricted" keep their word. */
const ROOMY = 200;

/** The views of a card, in the order of their tabs. */
const VIEWS = ["oracle", "versions", "legality"] as const;
type CardView = (typeof VIEWS)[number];
const VIEW_WORDS: Record<CardView, string> = { oracle: "Oracle", versions: "Versions", legality: "Legality" };

/** The views that a card's props can fill: the rules text always, the others when the card carries their values. */
export const viewsOf = (c: Card): CardView[] =>
  VIEWS.filter((v) => v === "oracle" || (v === "versions" ? !!(c.printing || c.prices || c.versions?.sets.length) : !!c.legal && Object.keys(c.legal).length > 0));

/** Whether a card `width` points wide is a phone's. */
export const phoneCard = (width: number): boolean => width > 0 && width < PHONE;

/** The picture's width for a card `width` points wide. */
export const pictureWidth = (width: number): number =>
  phoneCard(width) ? Math.max(SMALLEST_PICTURE, Math.min(PHONE_PICTURE, Math.floor(width - 24 - 12 - PHONE_COLUMN))) : PICTURE.width;

/** The picture's height for its width: with 12 points above and below it, the height of the card before "Show more". */
export const pictureHeight = (width: number): number => Math.round((width * PICTURE.height) / PICTURE.width);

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
function Rules(props: { line: string; narrow: boolean }) {
  const L = look();
  const style = () => sized(L.ui("under"), props.narrow ? NARROW_RULES : RULES);
  const side = () => Math.round(style().fontSize * 0.95);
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

/** "Oracle": the type, the rules text, and the power and toughness. */
function Oracle(props: { card: Card; narrow: boolean }) {
  const L = look();
  const c = props.card;
  const lines = (c.text ?? "").split("\n").filter((line) => line !== "");
  return (
    <View style={{ gap: 4 }}>
      <Text style={[sized(L.ui("under", "600"), TYPE_LINE), { color: L.c().inkQuiet }]}>{c.type}</Text>
      <View style={{ gap: PARAGRAPH }}>
        <Each of={lines} key={(line, i) => `${i}${line}`}>
          {(line) => <Rules line={line()} narrow={props.narrow} />}
        </Each>
      </View>
      <If when={c.pt}>{(pt) => <Text style={[L.ui("size", "700"), { color: L.c().ink, alignSelf: "flex-end", marginTop: 2 }]}>{pt()}</Text>}</If>
    </View>
  );
}

/**
 * The colour of each rarity, as Magic prints a set's symbol: black for a common (the text's own colour here), silver, gold, and
 * orange for a mythic rare; on a dark card, then on a light one, each at 4.5:1 or more there.
 */
const RARITY: Record<string, readonly [dark: string, light: string]> = {
  uncommon: ["#a9c4da", "#3b5a75"],
  rare: ["#e6c66a", "#735400"],
  mythic: ["#f79a5b", "#a03a00"],
  special: ["#d0a6f2", "#74309b"],
  bonus: ["#d0a6f2", "#74309b"],
};
const rarityColour = (L: ReturnType<typeof look>, rarity: string | undefined): string => RARITY[rarity ?? ""]?.[L.dark() ? 0 : 1] ?? L.c().inkQuiet;

/** A word in a pill of `colour`: a set's code, a price. */
function Chip(props: { text: string; colour: string; label?: string; width?: number }) {
  const L = look();
  return (
    <View
      accessibilityLabel={props.label}
      style={{ minWidth: props.width, minHeight: 22, paddingHorizontal: 7, borderRadius: 6, alignItems: "center", justifyContent: "center", flexShrink: 0, backgroundColor: alpha(props.colour, 0.16) }}
    >
      <Text style={[L.ui("under", "700"), { color: props.colour, fontVariant: ["tabular-nums"], numberOfLines: 1 }]}>{props.text}</Text>
    </View>
  );
}

/** The line under a set's name: its code in its rarity's colour, then what `after` gives (cut to one line unless `whole`), and a price at the right edge. */
function SetLine(props: { code: string; rarity?: string; after: string; price?: string; whole?: boolean }) {
  const L = look();
  const from = props.price?.startsWith("from ") ?? false;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Chip text={props.code.toUpperCase()} colour={rarityColour(L, props.rarity)} />
      <Text style={[L.ui("under"), { color: L.c().inkQuiet, flex: 1, minWidth: 0, numberOfLines: props.whole ? undefined : 1 }]}>{props.after}</Text>
      <If when={props.price}>
        {(price) => (
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4, flexShrink: 0 }}>
            <If when={from}>{() => <Text style={[L.ui("under"), { color: L.c().inkFaint }]}>from</Text>}</If>
            <Text style={[L.ui("under", "700"), { color: L.c().success, fontVariant: ["tabular-nums"] }]}>{price().replace(/^from /, "")}</Text>
          </View>
        )}
      </If>
    </View>
  );
}

/**
 * "Versions": the printing that was sent, with each of its prices in a pill, then under a line the other sets of the card,
 * newest first, and the day of the prices.
 */
function Versions(props: { card: Card; narrow: boolean; column: number }) {
  const L = look();
  const prices = () => (props.card.prices ? priceRows(props.card.prices) : []);
  const sets = () => props.card.versions?.sets ?? [];
  const left = () => props.card.versions?.more ?? 0;
  const rest = () => {
    if (props.card.versions?.over) return left() > 0 ? `And over ${left()} more sets on Scryfall.` : "And more sets on Scryfall.";
    return left() > 0 ? `And ${left()} more ${left() === 1 ? "set" : "sets"} on Scryfall.` : undefined;
  };
  const priced = () => !!props.card.prices && (prices().length > 0 || sets().some((v) => !!v.price));
  /** The rarity, the year and the number: in a phone's column the rarity has a line of its own. */
  const facts = (p: Printing) => {
    const rarity = rarityWords(p.rarity);
    const rest = [p.released?.slice(0, 4), `#${p.number}`].filter((part) => !!part).join(" · ");
    return rarity === "" ? rest : `${rarity}${props.narrow ? "\n" : " · "}${rest}`;
  };
  /** A set's year, but in a phone's column where its code and a price such as "from €2,277.81" leave it no room: about 11 points a letter of the code, 8.4 one of the price, and 67 for the year and the gaps. */
  const year = (v: Version) => (props.narrow && 67 + v.code.length * 11 + (v.price?.length ?? 0) * 8.4 > props.column ? "" : (v.year ?? ""));
  const words = (v: Version) => [v.set, v.year, v.rarity ? rarityWords(v.rarity).toLowerCase() : undefined, v.price].filter((part) => !!part).join(", ");
  return (
    <View style={{ gap: 8 }}>
      <View style={{ gap: 4 }}>
        <If when={props.card.printing}>
          {(p) => (
            <View style={{ gap: 2 }}>
              <Text style={[L.ui("size", "700"), { color: L.c().ink }]}>{p().set}</Text>
              <SetLine whole code={p().code} rarity={p().rarity} after={facts(p())} />
            </View>
          )}
        </If>
        <If when={prices().length > 0} else={<Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>Scryfall gives no price for this printing.</Text>}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
            <Each of={prices()} key={(row) => row.name}>
              {(row) => <Chip text={row().name === "USD foil" ? `${row().amount} foil` : row().amount} colour={L.c().success} />}
            </Each>
          </View>
        </If>
      </View>
      <If when={props.card.versions && sets().length === 0 && left() === 0}>
        {() => <Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>Scryfall knows no other set with this card.</Text>}
      </If>
      <If when={sets().length > 0}>
        {() => (
          <View style={{ gap: 8, paddingTop: 8, borderTopWidth: 1, borderColor: alpha(L.c().ink, 0.12) }}>
            <Text style={[L.ui("under", "600"), { color: L.c().inkQuiet }]}>Also printed in</Text>
            <Each of={sets()} key={(v) => v.code}>
              {(v) => (
                <View accessibilityLabel={words(v())}>
                  <Text style={[L.ui("under", "600"), { color: L.c().ink, numberOfLines: 1 }]}>{v().set}</Text>
                  <SetLine code={v().code} rarity={v().rarity} after={year(v())} price={v().price} />
                </View>
              )}
            </Each>
          </View>
        )}
      </If>
      <If when={rest()}>{(text) => <Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>{text()}</Text>}</If>
      <If when={priced()}>{() => <Text style={[L.ui("under"), { color: L.c().inkFaint }]}>{`Scryfall's prices on ${dayWords(props.card.prices!.on)}.`}</Text>}</If>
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
    // No gap between the rows: the seven then fit beside the picture on a computer, with no "Show more".
    <View>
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

/** The system's segmented control, where the app registered it (Moyo's app on an iPhone), or none: a desktop, Android, the web and a test have none. */
function systemSegmented(): typeof Controls.SegmentedControl | undefined {
  if (platform.os !== "ios") return undefined;
  try {
    const found = nativeModule<typeof Controls>("nsh-system-controls");
    return typeof found?.SegmentedControl === "function" ? found.SegmentedControl : undefined;
  } catch {
    return undefined;
  }
}

/**
 * What a letter of a label takes in the system's control (13 points, semibold), and the padding of a segment, in points: the
 * control shares its width equally and cuts a label that does not fit. Moyo's own estimate (`systemSegment` of
 * `ui/kit/system.ts`), which the kit does not export.
 */
const LETTER_POINTS = 6.8;
const SEGMENT_PAD = 12;

/**
 * How thick the drawn tabs are under a finger, in points: the iPhone's own segmented control is 32 (the human, 2026-12-21, of a
 * track of 44: "make the segmented control less thick"). A press still counts over the smallest height a finger is given,
 * 44 points on an iPhone and 48 on Android ("Make it the minimum touch target height"): each tab takes presses that far
 * above and below the track, where nothing else is pressed.
 */
const TRACK = 32;
const fingerHeight = (): number => (platform.os === "android" ? 48 : 44);

/**
 * The tabs over the views, as wide as the column: the system's segmented control on an iPhone, when every label fits its
 * segment; else NSH's `Tabs` drawn as one, a track with a pill on the view shown, `TRACK` points thick under a finger.
 */
function ViewTabs(props: { views: CardView[]; shown: CardView; onPick: (view: CardView) => void; width: number; narrow: boolean }) {
  const L = look();
  const System = systemSegmented();
  /** A label's type: the smaller of Moyo's sizes, two points smaller again in a phone's column, so that the three fit beside the picture. */
  const label = () => {
    const under = L.ui("under", "600");
    return props.narrow ? { ...under, fontSize: Number(under.fontSize ?? 13) - 2 } : under;
  };
  const fits = () => props.width > 0 && props.views.every((v) => VIEW_WORDS[v].length * LETTER_POINTS + SEGMENT_PAD <= (props.width - 4) / props.views.length);
  const drawn = (
    <Tabs
      accessibilityLabel="The card's views"
      orientation="horizontal"
      style={{ flexDirection: "row", padding: 2, gap: props.narrow ? 0 : 2, borderRadius: 9, backgroundColor: alpha(L.c().ink, 0.07) }}
      indicatorStyle={{ top: 2, bottom: 2, borderRadius: 7, backgroundColor: alpha(L.c().accent, 0.2), borderWidth: 1, borderColor: alpha(L.c().accent, 0.55) }}
    >
      <Each of={props.views} key={(v) => v}>
        {(v) => {
          const on = () => props.shown === v();
          return (
            <Tab
              selected={on()}
              onPress={() => props.onPick(v())}
              hoverStyle={on() ? undefined : { backgroundColor: alpha(L.c().ink, HOVER) }}
              hitSlop={L.finger ? { top: (fingerHeight() - TRACK) / 2, bottom: (fingerHeight() - TRACK) / 2 } : undefined}
              style={{ flexGrow: 1, flexBasis: "auto", minHeight: L.finger ? TRACK - 4 : 26, paddingHorizontal: props.narrow ? 2 : 8, borderRadius: 7, alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <Text style={[label(), { color: on() ? L.c().ink : L.c().inkQuiet, numberOfLines: 1 }]}>{VIEW_WORDS[v()]}</Text>
            </Tab>
          );
        }}
      </Each>
    </Tabs>
  );
  return (
    <If when={System && fits() ? System : undefined} else={drawn}>
      {(Segmented) => {
        const Control = Segmented();
        return (
          // No label of its own: VoiceOver reads each segment, as the system's control gives them.
          <Control
            items={props.views.map((v) => ({ title: VIEW_WORDS[v] }))}
            selectedIndex={props.views.indexOf(props.shown)}
            onChange={(e) => props.onPick(props.views[e.index] ?? "oracle")}
            style={{ alignSelf: "stretch" }}
          />
        );
      }}
    </If>
  );
}

/** How tall "Show more" is, and the room over it; under a finger it takes presses over `fingerHeight()`. */
const MORE = 26;
const OVER_MORE = 6;

/** "Show more" and "Show less", under a view that is taller than the card's picture leaves room for. */
function More(props: { open: boolean; onPress: () => void }) {
  const L = look();
  const words = () => (props.open ? "Show less" : "Show more");
  const spare = L.finger ? (fingerHeight() - MORE) / 2 : 0;
  return (
    <Button
      accessibilityLabel={words()}
      accessibilityState={{ expanded: props.open }}
      onPress={() => props.onPress()}
      hitSlop={L.finger ? { top: spare, bottom: spare } : undefined}
      hoverStyle={{ backgroundColor: alpha(L.c().ink, HOVER + 0.07) }}
      style={{ height: MORE, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 7, backgroundColor: alpha(L.c().ink, 0.07), cursor: "pointer" }}
    >
      <Text style={[L.ui("under", "600"), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{words()}</Text>
      <Icon name={props.open ? "chevron-up" : "chevron-down"} size={14} colour={L.c().inkQuiet} />
    </Button>
  );
}

function ScryfallCard(props: { card: Card }) {
  const L = look();
  const c = props.card;
  const picture = cardPicture();
  const views = viewsOf(c);
  const shown = signal<CardView>("oracle");
  const open = signal(false);
  const width = signal(0);
  const column = signal(0);
  const top = signal(0);
  const heights = { oracle: signal(0), versions: signal(0), legality: signal(0) };
  const picW = () => (width() > 0 ? pictureWidth(width()) : PICTURE.width);
  const picH = () => pictureHeight(picW());
  const narrow = () => column() > 0 && column() < NARROW;
  /** What the picture's height leaves under the name and the tabs: room for two lines and "Show more" at least, under a long name on a small phone. */
  const beside = () => Math.max(46 + OVER_MORE + MORE, picH() - top() - 8);
  /** The view that shows is taller than that room, so it is cut there, and "Show more" is under it. */
  const over = () => heights[shown()]() > beside() + 1;
  /** The views' room: the picture's height at first, then as tall as the view that shows, within a card of `TALLEST` points. */
  const room = () => {
    if (!over()) return beside();
    const foot = MORE + OVER_MORE;
    return open() ? Math.max(beside() - foot, Math.min(heights[shown()](), TALLEST - 24 - top() - 8 - foot)) : beside() - foot;
  };
  const measured = () => top() > 0 && heights.oracle() > 0;
  const holder = (v: CardView, view: () => JSX.Element) => (
    // Each view in the one cell of a grid: the hidden ones are not seen, pressed or read. It scrolls once "Show more" was
    // pressed and the card can grow no more; before, the wheel and the finger over it move the chat.
    <Scroll
      accessibilityElementsHidden={shown() !== v}
      scrollable={open()}
      {...FADE}
      style={{ gridRow: "1", gridColumn: "1", height: measured() ? room() : undefined, visibility: shown() === v ? "visible" : "hidden" }}
    >
      <View onLayout={(e) => heights[v].set(e.bounds.size.height)}>{view()}</View>
    </Scroll>
  );
  return (
    // The engine stretches its first view to the frame: the one inside it has the height of what it holds.
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ flexDirection: "row", gap: 12, padding: 12 }}
      >
        <If when={picture}>
          {(src) => <Image src={src()} fadeDuration={0} accessibilityElementsHidden style={{ width: picW(), height: picH(), borderRadius: Math.round(picW() * 0.06), alignSelf: "flex-start", objectFit: "cover" }} />}
        </If>
        <View onLayout={(e) => column.set(e.bounds.size.width)} style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <View onLayout={(e) => top.set(e.bounds.size.height)} style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 8, rowGap: 2 }}>
              <Text style={[L.ui("size", "700"), { color: L.c().ink, flexShrink: 1 }]}>{c.name}</Text>
              <Cost mana={c.mana ?? ""} />
            </View>
            <If when={views.length > 1}>{() => <ViewTabs views={views} shown={shown()} onPick={(v) => shown.set(v)} width={column()} narrow={narrow()} />}</If>
          </View>
          <View style={{ gap: OVER_MORE }}>
            <View style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)" }}>
              {holder("oracle", () => <Oracle card={c} narrow={narrow()} />)}
              <If when={views.includes("versions")}>{() => holder("versions", () => <Versions card={c} narrow={narrow()} column={column()} />)}</If>
              <If when={views.includes("legality")}>{() => holder("legality", () => <Legalities card={c} roomy={column() === 0 || column() >= ROOMY} />)}</If>
            </View>
            <If when={measured() && over()}>{() => <More open={open()} onPress={() => open.set(!open())} />}</If>
          </View>
        </View>
      </View>
    </View>
  );
}

start(() => <ScryfallCard card={paneProps() as unknown as Card} />);
