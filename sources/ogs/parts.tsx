// OGS's own parts, drawn in Moyo's look so that its panes and its board in a chat read as the app around them: a line of
// text, a glass button of a glyph or an icon, a group of such buttons of which one is lit, and a few words on a tint. Every
// colour is the theme's (`look()` of the kit); only the board keeps its wood (`goban.tsx`). Buttons with words are the kit's
// own `Button`.
import { type JSX, Text, View } from "nsh";
import { alpha, HOVER, Icon, type IconName, look, Press } from "moyo/kit";
import { BUTTON } from "./card";

/** A line of text: `under` for the quiet line under a title, `faint` for the least of them. */
export function Line(props: { text: string; under?: boolean; bold?: boolean; faint?: boolean; colour?: string; center?: boolean; lines?: number }) {
  const L = look();
  return (
    <Text
      style={[
        L.ui(props.under ? "under" : "size", props.bold ? "700" : "400"),
        { color: props.colour ?? (props.faint ? L.c().inkFaint : props.under ? L.c().inkQuiet : L.c().ink), textAlign: props.center ? "center" : "left", numberOfLines: props.lines, flexShrink: 1 },
      ]}
    >
      {props.text}
    </Text>
  );
}

/**
 * A square glass button of one glyph (`text`) or one icon: the bar's arrows, a tool. `lit` fills it with the accent, as the
 * one in use; `bare` draws no glass until lit or pointed, for a button inside a group that has its own ground.
 */
export function Glass(props: { name: string; text?: string; icon?: IconName; lit?: boolean; bare?: boolean; onPress: () => void }) {
  const L = look();
  const ink = () => (props.lit ? L.c().onAccent : L.c().ink);
  return (
    <Press
      name={props.name}
      onPress={() => props.onPress()}
      style={{
        width: BUTTON,
        height: BUTTON,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: props.lit ? L.c().accent : props.bare ? "transparent" : alpha(L.c().ink, L.dark() ? 0.08 : 0.06),
        borderWidth: props.bare || props.lit ? 0 : 1,
        borderColor: L.c().glassRim,
      }}
      hoverStyle={props.lit ? undefined : { backgroundColor: alpha(L.c().ink, (L.dark() ? 0.08 : 0.06) + HOVER) }}
    >
      <If when={props.icon} else={<Text style={[L.ui("size", "700"), { fontSize: 18, lineHeight: 22, color: ink() }]}>{props.text ?? ""}</Text>}>
        {(icon) => <Icon name={icon()} size={18} colour={ink()} />}
      </If>
    </Press>
  );
}

/** A group of glass buttons on one ground, of which one is lit: the tools. */
export function Group(props: { children: JSX.Element }) {
  const L = look();
  return (
    <View style={{ flexDirection: "row", gap: 2, padding: 3, borderRadius: 13, backgroundColor: alpha(L.c().ink, L.dark() ? 0.08 : 0.06), borderWidth: 1, borderColor: L.c().glassRim }}>{props.children}</View>
  );
}

/** A few words on a tint: a player, a game's result. `colour` tints it; none is quiet. */
export function Chip(props: { text: string; colour?: string; bold?: boolean }) {
  const L = look();
  return (
    <View style={{ height: 28, paddingHorizontal: 11, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: alpha(props.colour ?? L.c().ink, props.colour ? 0.16 : L.dark() ? 0.08 : 0.06), flexShrink: 1 }}>
      <Text style={[L.ui("under", props.bold ? "700" : "600"), { color: props.colour ?? L.c().ink, numberOfLines: 1 }]}>{props.text}</Text>
    </View>
  );
}
