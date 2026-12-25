// What the four cards share: the words' sizes, Magic's symbols, the chart of colours, the tabs, a frame that "Show more"
// opens, and the line that names 17Lands. Taken from Scryfall's card, so that the two look like one family.
import { Image, type JSX, platform, Scroll, signal, Text, View } from "nsh";
import { Button, Tab, Tabs } from "nsh/base";
import { alpha, HOVER, Icon, look } from "moyo/kit";
import { type Place, pictureAt } from "./pictures";
import { type ColorRow, colorWords, dayWords, type DeckRow, formatWords, type Named, percent, type Rank, RANK_NAMES, RANKS, type Source } from "./stats";
import { symbolOf } from "./symbols";

export type Look = ReturnType<typeof look>;

/** The size of every word: a message's own, never smaller, on lines 20 points apart. */
export function words(L: Look, weight?: string, line = 20) {
  const size = L.ui("size", weight);
  return { ...size, lineHeight: (Number(size.lineHeight ?? 24) * line) / 24 };
}

/** The number that leads a card. */
export function large(L: Look) {
  const size = L.ui("over", "700");
  return { ...size, fontSize: Number(size.fontSize ?? 18) * 1.35, lineHeight: Number(size.lineHeight ?? 28) * 1.1 };
}

/** Numbers under each other keep their digits in line. */
export const FIGURES = { fontVariant: ["tabular-nums" as const], numberOfLines: 1 };

/** A cost, `{1}{U}{U}`, or a deck's colours, `{W}{U}`, each symbol its own picture. */
export function Symbols(props: { mana: string; size?: number; label?: string }) {
  const L = look();
  const side = () => props.size ?? 17;
  const symbols = () => props.mana.match(/\{[^}]+\}/g) ?? [];
  return (
    <View accessibilityLabel={props.label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 2, flexShrink: 0 }}>
      <Each of={symbols()} key={(s, i) => `${s}${i}`}>
        {(s) => {
          const src = () => symbolOf(s().slice(1, -1), L.c().ink);
          return src() ? <Image src={src()!} fadeDuration={0} accessibilityLabel={s()} style={{ width: side(), height: side() }} /> : <Text style={[words(L), { color: L.c().inkQuiet }]}>{s()}</Text>;
        }}
      </Each>
    </View>
  );
}

/** `WU` as `{W}{U}`. */
export const manaOf = (colors: string): string => [...colors.toUpperCase()].map((c) => `{${c}}`).join("");

/** How wide the colours of the widest row are. */
export const symbolsWidth = (rows: DeckRow[]): number => Math.max(2, ...rows.map((r) => r.colors.length)) * 19 + Math.max(0, ...rows.map((r) => (r.splash ? 3 + r.splash.length * 14 : 0)));

/** The scale of a chart: how far its farthest win rate is from the average. */
export const farthest = (rows: ColorRow[], average: number): number => Math.max(0.01, ...rows.map((r) => Math.abs(r.rate - average)));

/**
 * The win rate of each deck's colours, as a bar that leaves the average to the right when it wins more, and to the left when it
 * wins less. The bars share one scale, so their lengths compare: `most` is the scale, and `symbols`
 * the width of the colours, of a chart that stands with another one. A
 * deck that splashes shows the splashed colours small, after its own.
 */
export function ColorChart(props: { rows: DeckRow[]; average: number; narrow: boolean; note?: number; most?: number; symbols?: number }) {
  const L = look();
  const most = () => props.most ?? farthest(props.rows, props.average);
  const symbols = () => props.symbols ?? symbolsWidth(props.rows);
  return (
    <View style={{ gap: props.narrow ? 2 : 4 }}>
      <Each of={props.rows} key={(r) => r.colors}>
        {(r) => {
          const by = () => r().rate - props.average;
          const tint = () => (by() >= 0 ? L.c().success : L.c().danger);
          const long = () => `${(Math.abs(by()) / most()) * 50}%` as const;
          const note = () => (props.narrow ? undefined : r().note);
          return (
            <View accessibilityLabel={[colorWords(r().colors), ...(r().splash ? [`splashing ${colorWords(r().splash!)}`] : []), `wins ${percent(r().rate)}`, r().note].join(", ")} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: symbols(), flexDirection: "row", alignItems: "flex-end", gap: 3 }}>
                <Symbols mana={manaOf(r().colors)} />
                <If when={r().splash}>{(splash) => <Symbols mana={manaOf(splash())} size={12} />}</If>
              </View>
              <View style={{ flex: 1, minWidth: 0, height: 14 }}>
                <View style={{ position: "absolute", top: 1, bottom: 1, left: by() >= 0 ? "50%" : undefined, right: by() >= 0 ? undefined : "50%", width: long(), minWidth: 2, borderRadius: 3, backgroundColor: alpha(tint(), 0.75) }} />
                <View style={{ position: "absolute", top: -3, bottom: -3, left: "50%", width: 1, backgroundColor: alpha(L.c().ink, 0.3) }} />
              </View>
              <Text style={[words(L, "600"), FIGURES, { color: L.c().ink, width: 58, textAlign: "right" }]}>{percent(r().rate)}</Text>
              <If when={note()}>{(text) => <Text style={[words(L), FIGURES, { color: L.c().inkQuiet, width: props.note ?? 112, textAlign: "right" }]}>{text()}</Text>}</If>
            </View>
          );
        }}
      </Each>
    </View>
  );
}

/** A line of a list of cards: how many, the name, and the cost at its end; `close` lines let a pack of 15 fit. A card that was `taken` stands out by a check too. */
export function CardLine(props: { card: Named; count?: number; taken?: boolean; close?: boolean }) {
  const L = look();
  return (
    <View
      accessibilityLabel={props.taken ? `${props.card.n}, taken` : undefined}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: props.close ? undefined : 22, paddingHorizontal: 6, borderRadius: 6, backgroundColor: props.taken ? alpha(L.c().accent, 0.22) : undefined }}
    >
      <If when={props.taken}>{() => <Icon name="check" size={14} colour={L.c().accent} />}</If>
      <Text style={[words(L, props.taken ? "700" : undefined, props.close ? 18 : 20), { color: L.c().ink, flexGrow: 1, flexShrink: 1, minWidth: 0, numberOfLines: 1 }]}>{(props.count ?? 1) > 1 ? `${props.count} ${props.card.n}` : props.card.n}</Text>
      <Symbols mana={props.card.m} size={15} />
    </View>
  );
}

/** Lines in one column, or in several that read downwards where there is room. */
export function Columns<T>(props: { of: T[]; parts: number; children: (item: T) => JSX.Element }) {
  const long = () => Math.ceil(props.of.length / props.parts);
  const parts = () => Array.from({ length: props.parts }, (_, i) => props.of.slice(i * long(), (i + 1) * long()));
  return (
    <View style={{ flexDirection: "row", gap: 8, marginHorizontal: -6 }}>
      <Each of={parts()} key={(_, i) => `${i}`}>
        {(part) => (
          <View style={{ flex: 1, minWidth: 0 }}>
            <Each of={part()} key={(_, i) => `${i}`}>
              {(item) => props.children(item())}
            </Each>
          </View>
        )}
      </Each>
    </View>
  );
}

/** Where the numbers come from, which 17Lands asks to be plain to see, and the day of the last game in them. */
export function Credit(props: { of: Source }) {
  const L = look();
  return <Text style={[words(L), { color: L.c().inkFaint }]}>{`${props.of.set} ${formatWords(props.of.format)}. Data from 17Lands, up to ${dayWords(props.of.to)}.`}</Text>;
}

/** The players whose games count, under a card's numbers and beside their source; none for a format whose players have no rank. */
export function Foot(props: { of: Source & { ranks: Partial<Record<Rank, unknown>> }; shown: Rank; onPick: (rank: Rank) => void; narrow: boolean }) {
  const ranks = RANKS.filter((rank) => props.of.ranks[rank]);
  return (
    <View style={{ flexDirection: props.narrow ? "column" : "row", alignItems: props.narrow ? "stretch" : "center", gap: props.narrow ? 6 : 12 }}>
      <If when={ranks.length > 1}>{() => <ViewTabs label="Players by rank" views={ranks} names={RANK_NAMES} shown={props.shown} onPick={props.onPick} narrow={false} />}</If>
      <View style={props.narrow ? undefined : { flex: 1, minWidth: 0 }}>
        <Credit of={props.of} />
      </View>
    </View>
  );
}

/** A card's picture `width` points wide, or its name in a frame when the picture did not come. */
export function CardPicture(props: { files: readonly string[]; card: Named; width: number }) {
  const L = look();
  const size = () => ({ width: props.width, height: heightOf(props.width), borderRadius: Math.round(props.width * 0.055) });
  return (
    <If
      when={pictureAt(props.files, props.card.at as Place | undefined)}
      else={
        <View style={[size(), { paddingHorizontal: "6%", paddingTop: Math.round(props.width * 0.035), backgroundColor: L.c().raised, borderWidth: 1, borderColor: alpha(L.c().ink, 0.25), overflow: "hidden" }]}>
          {/* As large as a card's own title, and where it stands, so that a pile leaves it in sight. */}
          <Text style={[words(L, "600"), { fontSize: props.width * 0.085, lineHeight: props.width * 0.12, color: L.c().ink, numberOfLines: 1 }]}>{props.card.n}</Text>
        </View>
      }
    >
      {(src) => <Image src={src()} fadeDuration={0} accessibilityLabel={props.card.n} style={[size(), { objectFit: "cover" }]} />}
    </If>
  );
}

/** How tall a card of `width` points is. */
export const heightOf = (width: number): number => Math.round((width * 88) / 63);

/** How thick the tabs are under a finger; a press counts over the smallest height that a finger is given. */
const TRACK = 32;
const fingerHeight = (): number => (platform.os === "android" ? 48 : 44);

/** The tabs over a card's views: a track with a pill on the view that shows. */
export function ViewTabs<V extends string>(props: { views: readonly V[]; names: Record<V, string>; shown: V; onPick: (view: V) => void; narrow: boolean; label?: string }) {
  const L = look();
  const spare = (fingerHeight() - TRACK) / 2;
  return (
    <Tabs
      accessibilityLabel={props.label ?? "The card's views"}
      orientation="horizontal"
      style={{ flexDirection: "row", padding: 2, gap: props.narrow ? 0 : 2, borderRadius: 9, backgroundColor: alpha(L.c().ink, 0.07) }}
      indicatorStyle={{ top: 2, bottom: 2, borderRadius: 7, backgroundColor: alpha(L.c().accent, 0.2), borderWidth: 1, borderColor: alpha(L.c().accent, 0.55) }}
    >
      <Each of={[...props.views]} key={(v) => v}>
        {(v) => {
          const on = () => props.shown === v();
          return (
            <Tab
              selected={on()}
              onPress={() => props.onPick(v())}
              hoverStyle={on() ? undefined : { backgroundColor: alpha(L.c().ink, HOVER) }}
              hitSlop={L.finger ? { top: spare, bottom: spare } : undefined}
              style={{ flexGrow: 1, flexBasis: "auto", minHeight: L.finger ? TRACK - 4 : 26, paddingHorizontal: props.narrow ? 1 : 8, borderRadius: 7, alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <Text style={[words(L, "600"), { color: on() ? L.c().ink : L.c().inkQuiet, numberOfLines: 1 }]}>{props.names[v()]}</Text>
            </Tab>
          );
        }}
      </Each>
    </Tabs>
  );
}

const MORE = 26;
const OVER_MORE = 6;

/** The foot of a cut view fades. The catalog's types of NSH do not name it yet, as in Scryfall's card. */
const FADE: object = { fadingEdgeLength: { end: 28 } };

/**
 * A view in `room` points: a taller one is cut there with "Show more" under it, which opens it to `most` points, where it
 * scrolls. A shorter one still takes the whole room, so that a tab never moves the chat, unless it `fits`: then it is as tall as it is. One
 * that does not fit in `room` is cut at `cut`, when that is given, so that opening it shows more.
 */
export function Fold(props: { room: number; most: number; cut?: number; fits?: boolean; onOpen?: (open: boolean) => void; children: JSX.Element }) {
  const L = look();
  const tall = signal(0);
  const open = signal(false);
  const room = () => (props.cut && tall() > props.room + 1 ? props.cut : props.room);
  const over = () => tall() > room() + 1;
  const foot = MORE + OVER_MORE;
  const height = () => (!over() ? (props.fits ? tall() : room()) : open() ? Math.max(room() - foot, Math.min(tall(), props.most - foot)) : room() - foot);
  const does = () => (open() ? "Show less" : "Show more");
  const spare = (fingerHeight() - MORE) / 2;
  return (
    <View style={{ gap: OVER_MORE }}>
      <Scroll scrollable={open()} {...FADE} style={{ height: tall() > 0 ? height() : undefined }}>
        <View onLayout={(e) => tall.set(e.bounds.size.height)}>{props.children}</View>
      </Scroll>
      <If when={over()}>
        {() => (
          <Button
            accessibilityLabel={does()}
            accessibilityState={{ expanded: open() }}
            onPress={() => {
              open.set(!open());
              props.onOpen?.(open());
            }}
            hitSlop={L.finger ? { top: spare, bottom: spare } : undefined}
            hoverStyle={{ backgroundColor: alpha(L.c().ink, HOVER + 0.07) }}
            style={{ height: MORE, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 7, backgroundColor: alpha(L.c().ink, 0.07), cursor: "pointer" }}
          >
            <Text style={[words(L, "600"), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{does()}</Text>
            <Icon name={open() ? "chevron-up" : "chevron-down"} size={14} colour={L.c().inkQuiet} />
          </Button>
        )}
      </If>
    </View>
  );
}
