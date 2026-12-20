// Scryfall's card in a chat, short: the card's picture on the left, 144 by 200 points (the human, 2026-12-19: "make the card
// picture ~twice as big"); on the right its name with its cost in Scryfall's symbols, its type, its rules text without its
// reminder text and with its symbols ({T}, {E}, {G}) drawn in the line, and a creature's power and toughness. The card is as tall as what it holds, and no shorter than its picture.
import { Image, signal, Text, View } from "nsh";
import { cardHeight, cardPicture, look, paneProps, start } from "moyo/kit";
import type { Card } from "./api";
import { symbolOf } from "./symbols";

/** The picture's size, in points: a Magic card's shape, 63 by 88 millimetres. */
const PICTURE = { width: 144, height: 200 };

/** Below this width of the words' column (a phone's), the cost goes under the name, and the rules text is a size smaller. */
const NARROW = 260;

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

function ScryfallCard(props: { card: Card }) {
  const L = look();
  const c = props.card;
  const picture = cardPicture();
  const lines = (c.text ?? "").split("\n").filter((line) => line !== "");
  const column = signal(0);
  const narrow = () => column() > 0 && column() < NARROW;
  return (
    // The engine stretches its first view to the frame: the one inside it has the height of what it holds.
    <View>
      <View onLayout={(e) => cardHeight(e.bounds.size.height)} style={{ flexDirection: "row", gap: 12, padding: 12, minHeight: picture ? PICTURE.height + 24 : undefined }}>
        <If when={picture}>
          {(src) => <Image src={src()} fadeDuration={0} accessibilityElementsHidden style={{ ...PICTURE, borderRadius: 7, alignSelf: "flex-start", objectFit: "cover" }} />}
        </If>
        <View onLayout={(e) => column.set(e.bounds.size.width)} style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <View style={{ flexDirection: narrow() ? "column" : "row", alignItems: "flex-start", gap: narrow() ? 4 : 8 }}>
            <Text style={[L.ui("size", "700"), { color: L.c().ink, flex: narrow() ? undefined : 1 }]}>{c.name}</Text>
            <Cost mana={c.mana ?? ""} />
          </View>
          <Text style={[L.ui("under", "600"), { color: L.c().inkQuiet }]}>{c.type}</Text>
          <View style={{ gap: 4, marginTop: 2 }}>
            <Each of={lines} key={(line, i) => `${i}${line}`}>
              {(line) => <Rules line={line()} step={narrow() ? "under" : "size"} />}
            </Each>
          </View>
          <If when={c.pt}>{(pt) => <Text style={[L.ui("size", "700"), { color: L.c().ink, alignSelf: "flex-end", marginTop: 2 }]}>{pt()}</Text>}</If>
        </View>
      </View>
    </View>
  );
}

start(() => <ScryfallCard card={paneProps() as unknown as Card} />);
