// OGS's own parts, drawn in Moyo's look so that its panes and its board in a chat read as the app around them: a line of
// text, a glass button of a glyph or an icon, a group of such buttons of which one is lit, and a few words on a tint. Every
// colour is the theme's (`look()` of the kit); only the board keeps its wood (`goban.tsx`). Buttons with words are the kit's
// own `Button`.
//
// The glass is the system's own where it has one: Apple's Liquid Glass on a Mac and an iPhone of system 26 and later, and
// Android's material (`glassEffect` of NSH). Elsewhere it is a light tint with a rim, as Moyo's own glass is on Linux and
// Windows. A button of NSH has no look of its own: what shows is drawn here.
import { type JSX, platform, Text, View } from "nsh";
import { alpha, HOVER, Icon, type IconName, look, Press } from "moyo/kit";
import { BUTTON } from "./card";

export { BUTTON };

/**
 * The glass that a button or a group of buttons is drawn on. The system's glass draws the surface itself, so no fill of
 * OGS's is put over it there: only the theme's ink as its tint. Given as an object, since the catalog builds with the types
 * of an NSH that names no glass.
 */
export function glassOf(dark: boolean, ink: string, rim: string): object {
  const own = platform.os === "macos" || platform.os === "ios";
  return {
    backgroundColor: own ? "transparent" : alpha(ink, dark ? 0.08 : 0.06),
    glassEffect: "regular",
    glassTintColor: alpha(ink, dark ? 0.1 : 0.06),
    backdropFilter: "blur(20px) saturate(180%)",
    borderWidth: 1,
    borderColor: own ? alpha(rim, 0.5) : rim,
  };
}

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
export function Glass(props: { name: string; text?: string; icon?: IconName; lit?: boolean; bare?: boolean; wide?: number; onPress: () => void }) {
  const L = look();
  const ink = () => (props.lit ? L.c().onAccent : L.c().ink);
  return (
    <Press
      name={props.name}
      onPress={() => props.onPress()}
      style={{
        // `wide`: its width where a narrow pane leaves it less than a button's (the kit's press part sizes itself, so no flex reaches it).
        width: props.wide ?? BUTTON,
        height: BUTTON,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        ...(props.lit ? { backgroundColor: L.c().accent } : props.bare ? { backgroundColor: "transparent" } : glassOf(L.dark(), L.c().ink, L.c().glassRim)),
      }}
      hoverStyle={props.lit ? undefined : { backgroundColor: alpha(L.c().ink, (L.dark() ? 0.08 : 0.06) + HOVER) }}
    >
      <If when={props.icon} else={<Text style={[L.ui("size", "700"), { fontSize: 18, lineHeight: 22, color: ink() }]}>{props.text ?? ""}</Text>}>
        {(icon) => <Icon name={icon()} size={18} colour={ink()} />}
      </If>
    </Press>
  );
}

/** The room between a group's buttons, and around them. */
export const GROUP_GAP = 2;
export const GROUP_PAD = 3;

/** A button's width in a group of `count` that has `room` points: a button's own side, or less in a narrow pane, 22 at least. */
export const sideIn = (room: number, count: number): number => Math.max(22, Math.min(BUTTON, Math.floor((room - GROUP_PAD * 2 - 2 - GROUP_GAP * (count - 1)) / count)));

/** A group of glass buttons on one ground, of which one is lit: the tools. */
export function Group(props: { children: JSX.Element }) {
  const L = look();
  return (
    <View style={{ flexDirection: "row", justifyContent: "center", gap: GROUP_GAP, padding: GROUP_PAD, borderRadius: 13, ...glassOf(L.dark(), L.c().ink, L.c().glassRim) }}>{props.children}</View>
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
