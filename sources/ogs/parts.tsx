// OGS's own parts: its colours, as online-go.com's in a light and a dark look, a button, a line of text and the empty state.
// OGS draws with NSH's own views and these, not with Moyo's parts, to stay small: a public extension is under 150 KB, and
// Moyo's parts bring the whole look with them. Its cards take the theme's colours (Moyo draws a card); its panes keep OGS's.
import { colorScheme, Text, View } from "nsh";

/** OGS's colours, light and dark: its green, the texts, the lines. */
export function colours() {
  const dark = colorScheme() === "dark";
  return {
    green: dark ? "#6cc777" : "#2f8f3a",
    ink: dark ? "#ecebe6" : "#1f1f1c",
    quiet: dark ? "#b9b6ad" : "#55534c",
    faint: dark ? "#8c8980" : "#7a776e",
    warn: dark ? "#e6a65c" : "#9a5a12",
    line: dark ? "#3b3a36" : "#dcd9d0",
    fill: dark ? "#2a2926" : "#efede6",
  };
}

/** The sizes of OGS's texts, in points. */
export const SIZE = { title: 16, text: 14, under: 12 } as const;

/** A line of text: `under` for the quiet lines under a row's title. */
export function Line(props: { text: string; under?: boolean; bold?: boolean; colour?: string; center?: boolean; lines?: number }) {
  const c = colours();
  return (
    <Text
      style={{
        fontSize: props.under ? SIZE.under : SIZE.text,
        fontWeight: props.bold ? "700" : "400",
        color: props.colour ?? (props.under ? c.faint : c.ink),
        textAlign: props.center ? "center" : "left",
        numberOfLines: props.lines,
        flexShrink: 1,
      }}
    >
      {props.text}
    </Text>
  );
}

/** A button: its text, or a glyph; lit when it is the one in use. */
export function Btn(props: { text: string; name?: string; lit?: boolean; main?: boolean; onPress: () => void }) {
  const c = colours();
  /** Read where it draws: a tool lit by a press changes as the press lands. */
  const filled = () => props.main || props.lit;
  return (
    <View
      accessibilityLabel={props.name ?? props.text}
      onPress={() => props.onPress()}
      style={{ minWidth: 32, height: 32, paddingHorizontal: 10, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: filled() ? c.green : c.fill }}
    >
      <Text style={{ fontSize: SIZE.text, fontWeight: "600", color: filled() ? "#ffffff" : c.ink }}>{props.text}</Text>
    </View>
  );
}

/** What a view shows with nothing to show: a title and a line on what to do. */
export function Empty(props: { title: string; line: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 }}>
      <Line text={props.title} bold center />
      <Line text={props.line} under center />
    </View>
  );
}
