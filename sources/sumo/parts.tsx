// The parts that the two cards share: their words, a wrestler's photo, the tabs, and the list under them.
import { cardPictures, alpha, HOVER, keys, look } from "moyo/kit";
import { Image, type JSX, platform, Scroll, Text, View } from "nsh";
import { Tab, Tabs } from "nsh/base";
import { COLUMNS, type Drawn, LINES, NAME_COLUMNS, NAME_HEIGHT, NAME_LINES, NAME_WIDTH, PER_SHEET } from "./facts";

export type Look = ReturnType<typeof look>;

/** From this width on, a card is a computer's: a chat of an iPhone gives 378 points. */
export const WIDE = 440;

/** From this width on, a maegashira's row has room for his home beside his name, and a bout for its ranks in full. */
export const ROOMY = 580;

/** The size of the cards' words: a message's own, never smaller, on closer lines, as Scryfall's and GitHub's cards have them. */
export function words(L: Look, weight?: string) {
  const size = L.ui("size", weight);
  return { ...size, lineHeight: (Number(size.lineHeight ?? 24) * 20) / 24 };
}

/** The card's name, larger. */
export function large(L: Look) {
  const size = L.ui("over", "700");
  return { ...size, lineHeight: Number(size.lineHeight ?? 28) * 0.88 };
}

/** Half of a row's width for each side's words. The longest names, "Wakamotoharu", are 117 points wide, and a phone's half is 120. */
export const HALF = { flexGrow: 1, flexBasis: 0, minWidth: 0 } as const;

/** A wrestler's photo, cut from its sheet, in a circle: the first letter of his name where there is none. */
export function Photo(props: { at?: number; name: string; size: number; faint?: boolean }) {
  const L = look();
  const sheets = cardPictures();
  const sheet = props.at === undefined ? undefined : sheets[Math.floor(props.at / PER_SHEET)];
  const cell = (props.at ?? 0) % PER_SHEET;
  return (
    <View
      accessibilityElementsHidden
      style={{ width: props.size, height: props.size, borderRadius: props.size / 2, overflow: "hidden", flexShrink: 0, alignItems: "center", justifyContent: "center", opacity: props.faint ? 0.45 : 1, backgroundColor: alpha(L.c().ink, 0.1) }}
    >
      <If when={sheet} else={<Text style={[words(L, "700"), { color: L.c().inkQuiet }]}>{props.name.slice(0, 1)}</Text>}>
        {(src) => (
          <Image
            src={src()}
            fadeDuration={0}
            style={{ position: "absolute", left: -(cell % COLUMNS) * props.size, top: -Math.floor(cell / COLUMNS) * props.size, width: COLUMNS * props.size, height: LINES * props.size }}
          />
        )}
      </If>
    </View>
  );
}

/** A ring name in the site's brushed kanji, cut from the sheet of names, the card's last picture, in the colour of the words around it. */
export function DrawnName(props: { drawn: Drawn; height: number; colour: string }) {
  const [at, width] = props.drawn;
  const scale = () => props.height / NAME_HEIGHT;
  return (
    <If when={cardPictures().at(-1)}>
      {(src) => (
        <View accessibilityElementsHidden style={{ width: width * scale(), height: props.height, overflow: "hidden", flexShrink: 0 }}>
          <Image
            src={src()}
            fadeDuration={0}
            style={{
              position: "absolute",
              left: -(at % NAME_COLUMNS) * NAME_WIDTH * scale(),
              top: -Math.floor(at / NAME_COLUMNS) * props.height,
              width: NAME_COLUMNS * NAME_WIDTH * scale(),
              height: NAME_LINES * props.height,
              tintColor: props.colour,
            }}
          />
        </View>
      )}
    </If>
  );
}

/** How thick the tabs are under a finger, in points, and how tall a press on them is: as on Scryfall's card. */
const TRACK = 32;
const fingerHeight = (): number => (platform.os === "android" ? 48 : 44);

/** The tabs over a list, as wide as the card. While the card's message is selected, left and right move through them. */
export function ListTabs(props: { label: string; names: string[]; shown: number; onPick: (at: number) => void }) {
  const L = look();
  const step = (by: number) => props.onPick(Math.max(0, Math.min(props.names.length - 1, props.shown + by)));
  keys({
    left: { word: "tab", label: "The tab before", run: () => step(-1) },
    right: { word: "tab", label: "The next tab", run: () => step(1) },
  });
  const spare = L.finger ? (fingerHeight() - TRACK) / 2 : 0;
  return (
    <Tabs
      accessibilityLabel={props.label}
      orientation="horizontal"
      style={{ flexDirection: "row", padding: 2, gap: 2, borderRadius: 9, backgroundColor: alpha(L.c().ink, 0.07) }}
      indicatorStyle={{ top: 2, bottom: 2, borderRadius: 7, backgroundColor: alpha(L.c().accent, 0.2), borderWidth: 1, borderColor: alpha(L.c().accent, 0.55) }}
    >
      <Each of={props.names} key={(name) => name}>
        {(name, i) => {
          const on = () => props.names[props.shown] === name();
          return (
            <Tab
              selected={on()}
              onPress={() => props.onPick(props.names.indexOf(name()))}
              hoverStyle={on() ? undefined : { backgroundColor: alpha(L.c().ink, HOVER) }}
              hitSlop={L.finger ? { top: spare, bottom: spare } : undefined}
              style={{ flexGrow: 1, flexBasis: 0, minHeight: L.finger ? TRACK - 4 : 26, borderRadius: 7, alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <Text style={[words(L, "600"), { color: on() ? L.c().ink : L.c().inkQuiet, numberOfLines: 1 }]}>{name()}</Text>
            </Tab>
          );
        }}
      </Each>
    </Tabs>
  );
}

/** The foot of a list that scrolls fades, so that the rest shows. The catalog builds with types that do not name it yet, as Scryfall's card says. */
const FADE: object = { fadingEdgeLength: { end: 28 } };

/**
 * The lists of the tabs in one place, as tall as the tallest, so that the chat does not move when a tab is pressed. A list
 * taller than `most` scrolls under a faded foot.
 */
export function Lists(props: { shown: number; most: number; lists: (() => JSX.Element)[] }) {
  return (
    <View style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)" }}>
      {props.lists.map((list, at) => (
        <Scroll accessibilityElementsHidden={props.shown !== at} {...FADE} style={{ gridRow: "1", gridColumn: "1", maxHeight: props.most, visibility: props.shown === at ? "visible" : "hidden" }}>
          {list()}
        </Scroll>
      ))}
    </View>
  );
}
