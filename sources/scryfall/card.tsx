// Scryfall's card in a chat, short: the card's picture on the left (the human, 2026-12-19: "make the card picture ~twice as
// big"), and on its right, at every width (the human, 2026-12-21: "text should be on the right"), its name with its cost in
// Scryfall's symbols, a row of tabs, and the view that they pick (the human, 2026-12-21: "default is Oracle text, but we could
// also have versions/prices, format legality"; "There should be a 'versions' tab with the different expansions it's in"):
// - "Oracle", the first: its type ("type should just be in the oracle tab"), then its rules text without its reminder text and
//   with its symbols ({T}, {E}, {G}) drawn in the line, and a creature's power and toughness;
// - "Versions": the printing that was sent (its set, number, rarity and year) with its prices on Scryfall the day that it was
//   sent, then the other sets that the card was printed in, newest first, each with its lowest price;
// - "Legality": its standing in the seven main formats, each with a mark and a word, never by its colour alone.
// A phone's card (under 400 points) has its name and its tabs across its whole width, then a smaller picture with the view on
// its right: three tabs do not fit the column beside a picture there ("Legality" was cut in a chat on an iPhone, 2026-12-21),
// and across the card each is wide enough for the system's control and for a finger. The views lie in
// one place, each in the same room: as tall as the tallest of the rules text, the legality and the head of "Versions", so the
// card never jumps as a tab changes, and 480 points at most for the card. A view taller than its room (the list of sets, a
// very long rules text) scrolls in it, its foot faded so that the rest shows there is more. The tabs are the
// system's segmented control on an iPhone, where Moyo's app registers it, and NSH's `Tabs` in Moyo's look elsewhere. A card
// sent by an earlier version carries none of these values: it shows the rules text alone, with no tabs. Everything comes in
// the card's props: the component reaches nothing.
import { Image, type JSX, nativeModule, platform, Scroll, signal, Text, View } from "nsh";
import { Tab, Tabs } from "nsh/base";
import type * as Controls from "nsh-system-controls";
import { alpha, cardHeight, cardPicture, HOVER, Icon, type IconName, look, paneProps, start } from "moyo/kit";
import type { Card } from "./api";
import { dayWords, FORMATS, type Legality, LEGALITY_WORDS, priceRows, printingLine, type Version } from "./facts";
import { symbolOf } from "./symbols";

/** The picture's largest size, in points: a Magic card's shape, 63 by 88 millimetres. */
const PICTURE = { width: 144, height: 200 };

/** The narrowest picture, and the widest of a phone's card, which keeps `PHONE_COLUMN` points for its words beside it. */
const SMALLEST_PICTURE = 80;
const PHONE_PICTURE = 110;
const PHONE_COLUMN = 190;

/** Under this width a card is a phone's: in a chat of an iPhone of 402 points it is 329 points wide, and 480 on a computer. */
const PHONE = 400;

/** The narrowest column of words beside the picture, room for the three tabs: the picture shrinks, down to `SMALLEST_PICTURE`, to leave it. */
const COLUMN = 184;

/** Below this width of the column of words (a phone's), the cost goes under the name, and the rules text is a size smaller. */
const NARROW = 260;

/** How much taller than the views' room "Versions" may be and still be shown whole, in points: two lines of its words. */
const NEARLY = 48;

/**
 * The foot of a view that scrolls fades over 28 points, so that the rest shows there is more. The catalog builds with the
 * types of NSH 0.9.0, which do not name `fadingEdgeLength` yet; the app's NSH draws it. Written plainly once the catalog
 * builds with NSH 0.10.
 */
const FADE: object = { fadingEdgeLength: { end: 28 } };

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

/** Whether a card `width` points wide is a phone's: its name and tabs go across it, over the picture and the view. */
export const phoneCard = (width: number): boolean => width > 0 && width < PHONE;

/**
 * The picture's width for a card `width` points wide: as large as it can be while the words keep `COLUMN` points beside it,
 * and in a phone's card `PHONE_COLUMN` points, up to `PHONE_PICTURE`.
 */
export const pictureWidth = (width: number): number =>
  phoneCard(width)
    ? Math.max(SMALLEST_PICTURE, Math.min(PHONE_PICTURE, Math.floor(width - 24 - 12 - PHONE_COLUMN)))
    : Math.max(SMALLEST_PICTURE, Math.min(PICTURE.width, Math.floor(width - 24 - 12 - COLUMN)));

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

/** "Oracle": the type, the rules text, and the power and toughness. */
function Oracle(props: { card: Card; narrow: boolean }) {
  const L = look();
  const c = props.card;
  const lines = (c.text ?? "").split("\n").filter((line) => line !== "");
  return (
    <View style={{ gap: 4 }}>
      <Text style={[L.ui("under", "600"), { color: L.c().inkQuiet }]}>{c.type}</Text>
      <Each of={lines} key={(line, i) => `${i}${line}`}>
        {(line) => <Rules line={line()} step={props.narrow ? "under" : "size"} />}
      </Each>
      <If when={c.pt}>{(pt) => <Text style={[L.ui("size", "700"), { color: L.c().ink, alignSelf: "flex-end", marginTop: 2 }]}>{pt()}</Text>}</If>
    </View>
  );
}

/** Another set of the card: its name, its code and year, and its price; on two lines in a narrow card, and on one in a wide one, where its year alone keeps room for its name. */
function SetRow(props: { version: Version; narrow: boolean }) {
  const L = look();
  const v = props.version;
  const line = [v.code.toUpperCase(), v.year].filter((part) => !!part).join(" · ");
  return (
    <If
      when={props.narrow}
      else={
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          <Text style={[L.ui("under", "600"), { color: L.c().ink, flex: 1, minWidth: 0, numberOfLines: 1 }]}>{v.set}</Text>
          <If when={v.year}>{(year) => <Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>{year()}</Text>}</If>
          <If when={v.price}>{(price) => <Text style={[L.ui("under", "700"), { color: L.c().ink, fontVariant: ["tabular-nums"] }]}>{price()}</Text>}</If>
        </View>
      }
    >
      {() => (
        <View>
          <Text style={[L.ui("under", "600"), { color: L.c().ink, numberOfLines: 1 }]}>{v.set}</Text>
          <Text style={[L.ui("under"), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{[line, v.price].filter((part) => !!part).join(" · ")}</Text>
        </View>
      )}
    </If>
  );
}

/**
 * The sets that "Versions" always shows whole, under the printing that was sent: the card's room is made for them. One in a
 * narrow column, where a set takes two lines: three made a phone's card 80 points taller than its legality needs, an empty
 * band under a short rules text (Black Lotus in a chat on an iPhone, 2026-12-21).
 */
const SETS_SEEN = { wide: 3, narrow: 1 };

/**
 * "Versions": the printing that was sent, with its prices on one line, then the other sets of the card, newest first, and the
 * day of the prices. The printing and the first `SETS_SEEN` sets say how tall they are (`onHead`): the card's room is made
 * for them, and the rest of the list scrolls in it.
 */
function Versions(props: { card: Card; narrow: boolean; onHead: (height: number) => void }) {
  const L = look();
  const amounts = () => (props.card.prices ? priceRows(props.card.prices).map((row) => (row.name === "USD foil" ? `${row.amount} foil` : row.amount)) : []);
  const sets = () => props.card.versions?.sets ?? [];
  const left = () => props.card.versions?.more ?? 0;
  const rest = () => {
    if (props.card.versions?.over) return left() > 0 ? `And over ${left()} more sets on Scryfall.` : "And more sets on Scryfall.";
    return left() > 0 ? `And ${left()} more ${left() === 1 ? "set" : "sets"} on Scryfall.` : undefined;
  };
  const priced = () => !!props.card.prices && (amounts().length > 0 || sets().some((v) => !!v.price));
  const row = (v: Version) => <SetRow version={v} narrow={props.narrow} />;
  const seen = () => (props.narrow ? SETS_SEEN.narrow : SETS_SEEN.wide);
  return (
    <View style={{ gap: props.narrow ? 6 : 3 }}>
      <View onLayout={(e) => props.onHead(e.bounds.size.height)} style={{ gap: props.narrow ? 6 : 3 }}>
        <View style={{ marginBottom: 4 }}>
          <If when={props.card.printing}>
            {(p) => (
              <View>
                <Text style={[L.ui("under", "700"), { color: L.c().ink }]}>{p().set}</Text>
                <Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>{printingLine(p())}</Text>
              </View>
            )}
          </If>
          <Text style={[L.ui("under", amounts().length > 0 ? "700" : "400"), { color: amounts().length > 0 ? L.c().ink : L.c().inkQuiet, fontVariant: ["tabular-nums"] }]}>
            {amounts().length > 0 ? amounts().join(" · ") : "Scryfall gives no price for this printing."}
          </Text>
        </View>
        <If when={props.card.versions && sets().length === 0 && left() === 0}>
          {() => <Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>Scryfall knows no other set with this card.</Text>}
        </If>
        <If when={sets().length > 0}>{() => <Text style={[L.ui("under", "700"), { color: L.c().inkQuiet }]}>Also printed in</Text>}</If>
        <Each of={sets().slice(0, seen())} key={(v) => v.code}>
          {(v) => row(v())}
        </Each>
      </View>
      <Each of={sets().slice(seen())} key={(v) => v.code}>
        {(v) => row(v())}
      </Each>
      <If when={rest()}>{(words) => <Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>{words()}</Text>}</If>
      <If when={priced()}>{() => <Text style={[L.ui("under"), { color: L.c().inkFaint, marginTop: 2 }]}>{`Scryfall's prices on ${dayWords(props.card.prices!.on)}.`}</Text>}</If>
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
  /** A label's type: the smaller of Moyo's sizes, a point smaller again in a phone's column, so that the three fit beside the picture. */
  const label = () => {
    const under = L.ui("under", "600");
    return props.narrow ? { ...under, fontSize: Number(under.fontSize ?? 13) - 1 } : under;
  };
  const fits = () => props.width > 0 && props.views.every((v) => VIEW_WORDS[v].length * LETTER_POINTS + SEGMENT_PAD <= (props.width - 4) / props.views.length);
  const drawn = (
    <Tabs
      accessibilityLabel="The card's views"
      orientation="horizontal"
      style={{ flexDirection: "row", padding: 2, gap: 2, borderRadius: 9, backgroundColor: alpha(L.c().ink, 0.07) }}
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
              style={{ flexGrow: 1, flexBasis: "auto", minHeight: L.finger ? TRACK - 4 : 26, paddingHorizontal: props.narrow ? 4 : 8, borderRadius: 7, alignItems: "center", justifyContent: "center", cursor: "pointer" }}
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

function ScryfallCard(props: { card: Card }) {
  const L = look();
  const c = props.card;
  const picture = cardPicture();
  const views = viewsOf(c);
  const shown = signal<CardView>("oracle");
  const width = signal(0);
  const column = signal(0);
  const top = signal(0);
  const heights = { oracle: signal(0), versions: signal(0), legality: signal(0) };
  const head = signal(0);
  const phone = () => phoneCard(width());
  const picW = () => (width() > 0 ? pictureWidth(width()) : PICTURE.width);
  const picH = () => Math.round((picW() * PICTURE.height) / PICTURE.width);
  const narrow = () => column() > 0 && column() < NARROW;
  /**
   * The views' room, the same for each: as tall as the tallest of the rules text, the legality and the first part of
   * "Versions", and as the picture beside them; never past a card of `TALLEST` points. A view taller than its room scrolls.
   */
  const room = () => {
    const beside = picture ? (phone() ? picH() : picH() - top() - 8) : 0;
    const wanted = Math.max(heights.oracle(), heights.legality(), head(), beside);
    // "Versions" a line or two taller than that is shown whole: a scroll for its last line alone cut the day of the prices.
    const whole = heights.versions();
    return Math.min(whole > wanted && whole <= wanted + NEARLY ? whole : wanted, TALLEST - 24 - top() - 8);
  };
  const measured = () => top() > 0 && heights.oracle() > 0;
  const holder = (v: CardView, view: () => JSX.Element) => (
    // Each view in the one cell of a grid, in its own scroll of the views' room: the hidden ones are not seen, pressed or read.
    <Scroll
      accessibilityElementsHidden={shown() !== v}
      {...FADE}
      style={{ gridRow: "1", gridColumn: "1", height: measured() ? room() : undefined, visibility: shown() === v ? "visible" : "hidden" }}
    >
      <View onLayout={(e) => heights[v].set(e.bounds.size.height)}>{view()}</View>
    </Scroll>
  );
  /** The name with its cost, and the tabs: over the views on a computer, across the whole card on a phone. */
  const headOf = () => (
    <View onLayout={(e) => top.set(e.bounds.size.height)} style={{ gap: 8 }}>
      <View style={{ flexDirection: narrow() && !phone() ? "column" : "row", alignItems: "flex-start", gap: narrow() && !phone() ? 4 : 8 }}>
        <Text style={[L.ui("size", "700"), { color: L.c().ink, flex: narrow() && !phone() ? undefined : 1 }]}>{c.name}</Text>
        <Cost mana={c.mana ?? ""} />
      </View>
      <If when={views.length > 1}>
        {() => <ViewTabs views={views} shown={shown()} onPick={(v) => shown.set(v)} width={phone() ? width() - 24 : column()} narrow={narrow() && !phone()} />}
      </If>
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
        style={{ gap: 8, padding: 12 }}
      >
        <If when={phone()}>{() => headOf()}</If>
        <View style={{ flexDirection: "row", gap: 12, minHeight: picture ? picH() : undefined }}>
          <If when={picture}>
            {(src) => <Image src={src()} fadeDuration={0} accessibilityElementsHidden style={{ width: picW(), height: picH(), borderRadius: picW() < PICTURE.width ? 5 : 7, alignSelf: "flex-start", objectFit: "cover" }} />}
          </If>
          <View onLayout={(e) => column.set(e.bounds.size.width)} style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <If when={!phone()}>{() => headOf()}</If>
            <View style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)" }}>
              {holder("oracle", () => <Oracle card={c} narrow={narrow()} />)}
              <If when={views.includes("versions")}>{() => holder("versions", () => <Versions card={c} narrow={narrow()} onHead={head.set} />)}</If>
              <If when={views.includes("legality")}>{() => holder("legality", () => <Legalities card={c} roomy={column() === 0 || column() >= ROOMY} />)}</If>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

start(() => <ScryfallCard card={paneProps() as unknown as Card} />);
