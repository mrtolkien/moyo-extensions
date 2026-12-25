// What the pane and the card draw alike: a move's input as arrows and buttons, its numbers, the bar of its frames and its
// facts. A card's component imports this file, so nothing here fetches or names a site.
import { fontScale, Image, type JSX, signal, Text, View, cleanup } from "nsh";
import { alpha, Icon, look } from "moyo/kit";
import { artOf, familyOf } from "./buttons";
import { partsOf, partsOfNumbers, partsOfSoul, type Part, spokenInput } from "./input";
import { type Fact, type Logo, type Move, NUMBERS, type NumberName, standingOf, type Stretch, stretchesOf } from "./moves";

export type Look = ReturnType<typeof look>;

/** The one size of the words: a message's own, never smaller, its lines a little closer. Weight and colour make the hierarchy. */
export function words(L: Look, weight?: string) {
  const size = L.ui("size", weight);
  return { ...size, lineHeight: Number(size.lineHeight ?? 24) * (20 / 24) };
}

/** How wide a text in bold is drawn, a little more than less: a view that must choose its layout has no other way to know. */
export function widthOf(text: string, style: { fontSize?: unknown }): number {
  let ems = 0;
  for (const c of text) ems += /[mwMW@]/.test(c) ? 0.87 : /[\siljtfrI.,:;()[\]'|/]/.test(c) ? 0.36 : /[A-Z+~]/.test(c) ? 0.66 : /\d/.test(c) ? 0.64 : 0.58;
  return Math.ceil(ems * Number(style.fontSize ?? 16) * fontScale());
}

/** A colour for the dark theme and one for the light theme, each at 4.5:1 or more on its ground. */
type Pair = readonly [dark: string, light: string];
const BLUE: Pair = ["#7cc4f5", "#0f5f96"];
const RED: Pair = ["#ff8f8f", "#b3202b"];
const GREEN: Pair = ["#86dc8c", "#23691f"];
const of = (L: Look, pair: Pair): string => pair[L.dark() ? 0 : 1];

/** The frames' colours, as the games' own training modes draw them: green before the hit, red while it hits, blue after. */
const FRAMES: Record<Stretch["is"], Pair> = { startup: GREEN, active: RED, gap: GREEN, recovery: BLUE };

const TURN: Record<number, number> = { 8: 0, 9: 45, 6: 90, 3: 135, 2: 180, 1: 225, 4: 270, 7: 315 };

/** The most parts of an input that a line draws: a longer one, or one with words, is clearer as its text. */
const MOST_PARTS = 14;
/** An input without the words that end it, `(SA2)` or `(air)`: the arrows leave them out, and the input's own line says them. `HP+(Start)` is a button. */
const plainInput = (input: string): string => input.replace(/(?<!\+\s*)\s*\((?=[^)]*[a-z]{2}|[A-Z]{4}|(?:SA|VS|VT)\d|CA\)|AIR)[^)]*\)\s*$/, "");
/** The parts of an input to draw, as its game writes one; the neutral direction draws nothing. */
export const drawnParts = (input: string, game: string): Part[] => {
  const family = familyOf(game);
  let text = plainInput(input);
  // Rising Thunder names its directions with letters before a plus: `B+H` is back and H.
  if (/^Rising Thunder/.test(game)) text = text.replace(/^(j\.)?([FBD])\+/i, (_, air: string | undefined, way: string) => `${air ?? ""}${{ F: 6, B: 4, D: 2 }[way.toUpperCase() as "F" | "B" | "D"]}`);
  const parts = family === "tekken" ? partsOfNumbers(text) : family === "numbers" ? partsOfNumbers(text, true) : family === "soul" ? partsOfSoul(text) : partsOf(text);
  return parts
    .filter((p) => !(p.is === "way" && p.way === 5))
    // Plasma Sword has one kick: `KK` is a kick, then another.
    .flatMap((p) => (p.is === "button" && /^K{2,}$/.test(p.button) && /^Plasma Sword/.test(game) ? [...p.button].map((button) => ({ ...p, button })) : [p]));
};
/** Whether an input draws as arrows and buttons: it has some, each with its icon, and no words but a stance's. */
export function drawable(input: string, game: string): boolean {
  const family = familyOf(game);
  const parts = drawnParts(input, game);
  return (
    parts.length <= MOST_PARTS &&
    // A choice whose one side is not drawn, as neutral in `5/6KK`, would say something else.
    parts.every((p, i) => p.is !== "or" || (parts[i - 1] !== undefined && parts[i + 1] !== undefined && parts[i + 1]!.is !== "or")) &&
    parts.some((p) => p.is === "way" || p.is === "button") &&
    parts.every((p) => (p.is === "button" ? !!artOf(family, p.button) : p.is !== "word" || /^(?:(?:j|nj|dj|cl|cr|st|c|f)\.?|360°|720°)$/i.test(p.word)))
  );
}

/** An input drawn: an arrow for each direction, its game's icon for each button. A held one has a line under it. */
export function DrawnInput(props: { input: string; game: string; size?: number }) {
  const L = look();
  const side = () => props.size ?? 26;
  const parts = () => drawnParts(props.input, props.game);
  return (
    <View accessible accessibilityLabel={spokenInput(props.input, parts())} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 3, maxWidth: "100%" }}>
      <Each of={parts()} key={(p, i) => `${i}${JSON.stringify(p)}`}>
        {(part) => {
          const p = part();
          const line = (p.is === "way" || p.is === "button") && p.held ? { borderBottomWidth: 2, paddingBottom: 2, borderColor: L.c().ink } : {};
          if (p.is === "way")
            return (
              <View style={line}>
                <View style={{ width: side(), height: side(), alignItems: "center", justifyContent: "center", borderRadius: 6, backgroundColor: alpha(L.c().ink, 0.08) }}>
                  <View style={{ transform: [{ rotate: `${TURN[p.way] ?? 0}deg` }] }}>
                    <Icon name="arrow-up" size={side() - 8} colour={L.c().ink} />
                  </View>
                </View>
              </View>
            );
          const art = p.is === "button" ? artOf(familyOf(props.game), p.button) : undefined;
          if (art)
            return (
              <View style={line}>
                <Image src={art.url} fadeDuration={0} style={{ width: side() * art.width, height: side() }} />
              </View>
            );
          if (p.is === "then") return <Icon name="chevron-right" size={16} colour={L.c().inkQuiet} />;
          return <Text style={[words(L, "600"), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{p.is === "word" ? (/^j\.?$/i.test(p.word) ? "air" : p.word) : "or"}</Text>;
        }}
      </Each>
    </View>
  );
}

/** A game's logo in a box of its own ground, since most are drawn for a dark one. It says no `name` where the button around it does. `room` is the most that the box takes. */
export function LogoPlate(props: { src: string; logo: Logo; name?: string; room: { width: number; height: number }; fill?: boolean; onError?: () => void }) {
  const cut = () => props.logo.cut;
  const by = () => Math.min((props.room.width - 10) / cut()[2], (props.room.height - 6) / cut()[3]);
  return (
    <View
      {...(props.name ? { accessible: true, accessibilityLabel: props.name } : { accessibilityElementsHidden: true })}
      style={{ width: props.fill ? props.room.width : Math.round(cut()[2] * by()) + 10, height: props.room.height, alignItems: "center", justifyContent: "center", borderRadius: 6, backgroundColor: props.logo.light ? "#e9ebef" : "#17181d" }}
    >
      <View style={{ width: cut()[2] * by(), height: cut()[3] * by(), overflow: "hidden" }}>
        <Image src={props.src} fadeDuration={0} onError={() => props.onError?.()} style={{ position: "absolute", left: -cut()[0] * by(), top: -cut()[1] * by(), width: props.logo.width * by(), height: props.logo.height * by(), objectFit: "fill" }} />
      </View>
    </View>
  );
}

/** The colour of a value: green where the attacker acts first, red where a block lets the opponent punish, else the text's. */
export const valueColour = (L: Look, game: string, name: NumberName, value: string): string => {
  if (name !== "hit" && name !== "block" && name !== "advantage") return L.c().ink;
  const standing = standingOf(value, game, name === "block" ? "block" : "hit");
  return standing === "good" ? L.c().success : standing === "bad" ? L.c().danger : L.c().ink;
};

/** The names that lose their "On" where they stand beside their value. */
const SHORT: Partial<Record<NumberName, string>> = { hit: "Hit", block: "Block" };
/** The three columns of the numbers, as shares of the width: the third holds the longest names. */
const SHARES = [0.3, 0.31, 0.39] as const;
/** The points between a name and its value, and the least between two columns. */
const [NEAR, BETWEEN] = [6, 8];

/** The numbers that a move has, each with its name before it: in three columns that line up, or two, where `across` points hold each whole; else one after another. The names of the first three take the colours of the frames' bar. */
export function Numbers(props: { game: string; move: Move; across?: number }) {
  const L = look();
  const cells = () => NUMBERS.flatMap(([name, label]) => (props.move[name] !== undefined ? [{ name, label, value: props.move[name]! }] : []));
  const nameOf = (c: { name: NumberName; label: string }) => SHORT[c.name] ?? c.label;
  /** The width of each cell, in columns: three, or two where three do not fit, as beside the picture on a phone. */
  const columns = (): number[] | undefined => {
    if (props.across === undefined) return undefined;
    // Two points stay free: cells that fill a line to the point go under one another once the screen rounds them.
    const across = props.across - 2;
    const needs = cells().map((c) => widthOf(nameOf(c), words(L)) + NEAR + widthOf(c.value, words(L)));
    // A value too long for its column has a line of its own, and the short ones still stand in theirs: `all` is that line.
    const all = -1;
    const placed = (columns: number, most: number) => {
      let at = 0;
      return needs.map((n) => (n > most ? ((at = 0), all) : at++ % columns));
    };
    const three = placed(3, SHARES[2] * across - BETWEEN);
    if (three.filter((c) => c === all).length <= 1 && three.every((c, i) => c === all || needs[i]! + BETWEEN <= SHARES[c as 0 | 1 | 2] * across)) return three.map((c) => (c === all ? across : Math.floor(SHARES[c as 0 | 1 | 2] * across)));
    const two = placed(2, across * 0.55);
    const [left, right] = [0, 1].map((side) => Math.max(0, ...needs.filter((_, i) => two[i] === side)));
    const spare = across - left! - right! - BETWEEN;
    if (spare < 0) return undefined;
    const first = left! + BETWEEN + Math.floor(Math.min(spare / 2, 24));
    return two.map((c) => (c === all ? across : c === 0 ? first : across - first));
  };
  const colour = (name: NumberName) => (stretchesOf(props.move) && (name === "startup" || name === "active" || name === "recovery") ? of(L, FRAMES[name]) : L.c().inkQuiet);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 4, columnGap: columns() ? 0 : 16 }}>
      <Each of={cells()} key={(c) => `${c.name}${c.value}`}>
        {(cell, i) => {
          const c = cell();
          return (
            // A value with no room beside its name goes under it.
            <View accessible accessibilityLabel={`${c.label}: ${c.value}`} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: NEAR, maxWidth: "100%", ...((all) => (all ? { width: all[i()]! } : {}))(columns()) }}>
              <Text style={[words(L), { color: colour(c.name), numberOfLines: 1 }]}>{nameOf(c)}</Text>
              <Text style={[words(L, "700"), { color: valueColour(L, props.game, c.name, c.value), flexShrink: 1, fontVariant: ["tabular-nums"], numberOfLines: 4 }]}>{c.value}</Text>
            </View>
          );
        }}
      </Each>
    </View>
  );
}

/** The move's frames from its first to its last, in the frames' colours; nothing where the wiki's numbers do not add up to its total. */
export function FrameBar(props: { move: Move }) {
  const L = look();
  const stretches = () => stretchesOf(props.move);
  const spoken = (all: Stretch[]) => `${all.reduce((n, s) => n + s.frames, 0)} frames`;
  return (
    <If when={stretches()}>
      {(all) => (
        <View accessible accessibilityLabel={spoken(all())} style={{ flexDirection: "row", height: 10, gap: 2 }}>
          <Each of={all()} key={(s, i) => `${i}${s.is}${s.frames}`}>
            {(s) => <View style={{ flexGrow: s().frames, flexBasis: 0, minWidth: 3, borderRadius: 3, backgroundColor: alpha(of(L, FRAMES[s().is]), s().is === "gap" ? 0.4 : 0.9) }} />}
          </Each>
        </View>
      )}
    </If>
  );
}

/** What a move has past its numbers: how it is blocked, what it cancels into, then what its game alone records. */
export const factsOf = (move: Move): Fact[] => [
  ...(move.guard ? [["Guard", move.guard] as Fact] : []),
  ...(move.cancel ? [[/^[+-]?\d/.test(move.cancel) ? "On cancel" : "Cancels into", move.cancel] as Fact] : []),
  ...(move.invincible ? [["Invincible", move.invincible] as Fact] : []),
  ...(move.total ? [["Total frames", move.total] as Fact] : []),
  ...(move.more ?? []),
];

/** Facts in lines, the name at the left and the value at the right; a long value goes under its name. */
export function Facts(props: { facts: Fact[] }) {
  const L = look();
  return (
    <View>
      <Each of={props.facts} key={(f, i) => `${i}${f[0]}${f[1]}`}>
        {(fact) => {
          const [name, value] = fact();
          const long = value.length + name.length > 34;
          return (
            <View accessible accessibilityLabel={`${name}: ${value}`} style={{ flexDirection: long ? "column" : "row", flexWrap: long ? "nowrap" : "wrap", justifyContent: "space-between", columnGap: 12, paddingVertical: 4, borderTopWidth: 1, borderColor: alpha(L.c().ink, 0.08) }}>
              <Text style={[words(L), { color: L.c().inkQuiet, flexShrink: 1, maxWidth: "100%" }]}>{name}</Text>
              <Text style={[words(L, "600"), { color: L.c().ink, flexShrink: 1, textAlign: long ? "left" : "right" }]}>{value}</Text>
            </View>
          );
        }}
      </Each>
    </View>
  );
}

/** The wiki's words about a move, a line for each of its points. */
export function Notes(props: { text: string }) {
  const L = look();
  return (
    <View style={{ gap: 4 }}>
      <Each of={props.text.split("\n")} key={(line, i) => `${i}${line}`}>
        {(line) => <Text style={[words(L), { color: L.c().ink }]}>{line()}</Text>}
      </Each>
    </View>
  );
}

/** A GIF from the sheet of its frames, one after another. `paused` holds the frame that shows. */
export function Moving(props: { src: string; width: number; height: number; ms: number[]; paused: boolean; name: string }) {
  const at = signal(0);
  let timer: ReturnType<typeof setTimeout>;
  // It goes on asking while paused, so that a press moves it again at once.
  const next = () => {
    if (!props.paused) at.set((at() + 1) % props.ms.length);
    timer = setTimeout(next, props.ms[at()] ?? 100);
  };
  timer = setTimeout(next, props.ms[0] ?? 100);
  cleanup(() => clearTimeout(timer));
  return (
    <View accessible accessibilityLabel={props.name} style={{ width: props.width, height: props.height, overflow: "hidden" }}>
      <Image src={props.src} fadeDuration={0} style={{ position: "absolute", left: 0, top: -at() * props.height, width: props.width, height: props.height * props.ms.length, objectFit: "fill" }} />
    </View>
  );
}

/** The size of a picture in a box, its shape kept, never drawn at more than twice its own size. */
export function fitted(width: number, height: number, most: { width: number; height: number }): { width: number; height: number } {
  const by = Math.min(most.width / width, most.height / height, 2);
  return { width: Math.round(width * by), height: Math.round(height * by) };
}

export type { JSX };
