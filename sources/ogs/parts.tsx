// OGS's own parts, drawn in Moyo's look so that its panes and its board in a chat read as the app around them: a line of
// text, a glass button of a glyph or an icon, a group of such buttons of which one is lit, and a few words on a tint. Every
// colour is the theme's (`look()` of the kit); only the board keeps its wood (`goban.tsx`). Buttons with words are the kit's
// own `Button`.
//
// The glass is a light tint of the theme's ink with a rim, as Moyo's own quiet buttons are. The system's glass
// (`glassEffect` of NSH, Liquid Glass on a Mac) is not used: in Moyo 0.106.0 on a Mac, a view of an extension that draws
// it gets a frame of no size, and its pane shows nothing (seen in the test window, 2026-12-22). A button of NSH has no
// look of its own: what shows is drawn here.
import { Canvas, type JSX, Text, View } from "nsh";
import { alpha, HOVER, Icon, type IconName, look, Press } from "moyo/kit";
import { BUTTON } from "./card";

export { BUTTON };

/** The glass that a button or a group of buttons is drawn on: a tint of the ink, and a rim. */
export const glassOf = (dark: boolean, ink: string, rim: string): object => ({ backgroundColor: alpha(ink, dark ? 0.1 : 0.06), borderWidth: 1, borderColor: rim });

/** The marks that a tool puts, and the stone: what a tool's button shows. */
export type Shape = "stone" | "triangle" | "square" | "circle" | "cross" | "letter";

/**
 * A tool's sign, drawn: a font draws a triangle, a square and a circle at three sizes, and the tools then look uneven.
 * Each is drawn in the same square, with the same line.
 */
export function Sign(props: { shape: Shape; colour: string }) {
  return (
    <Canvas
      style={{ width: 18, height: 18 }}
      draw={(cx, { width }) => {
        const m = width / 2;
        const r = width * 0.36;
        cx.strokeStyle = props.colour;
        cx.fillStyle = props.colour;
        cx.lineWidth = 1.8;
        cx.lineJoin = "round";
        cx.lineCap = "round";
        cx.beginPath();
        if (props.shape === "stone") {
          cx.arc(m, m, r, 0, Math.PI * 2);
          cx.fill();
        } else if (props.shape === "triangle") {
          cx.moveTo(m, m - r);
          cx.lineTo(m + r, m + r * 0.8);
          cx.lineTo(m - r, m + r * 0.8);
          cx.closePath();
          cx.stroke();
        } else if (props.shape === "square") {
          cx.rect(m - r * 0.85, m - r * 0.85, r * 1.7, r * 1.7);
          cx.stroke();
        } else if (props.shape === "circle") {
          cx.arc(m, m, r, 0, Math.PI * 2);
          cx.stroke();
        } else if (props.shape === "cross") {
          cx.moveTo(m - r * 0.8, m - r * 0.8);
          cx.lineTo(m + r * 0.8, m + r * 0.8);
          cx.moveTo(m + r * 0.8, m - r * 0.8);
          cx.lineTo(m - r * 0.8, m + r * 0.8);
          cx.stroke();
        } else {
          cx.font = `700 ${Math.round(width * 0.8)}px sans-serif`;
          cx.textAlign = "center";
          cx.textBaseline = "middle";
          cx.fillText("A", m, m + 1);
        }
      }}
    />
  );
}

/**
 * A smaller button of the kit (`small` of its `Button`), given as an object: the catalog builds with the kit of a Moyo
 * that names no small button, and draws it at the usual size.
 */
export const SMALL: object = { small: true };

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
 * A square glass button of one glyph (`text`), one icon, or one drawn sign (`shape`): the row's arrows, a tool. `lit` fills it with the accent, as the
 * one in use; `bare` draws no glass until lit or pointed, for a button inside a group that has its own ground.
 */
export function Glass(props: { name: string; text?: string; icon?: IconName; shape?: Shape; lit?: boolean; bare?: boolean; wide?: number; onPress: () => void }) {
  const L = look();
  const ink = () => (props.lit ? L.c().onAccent : L.c().ink);
  return (
    <Press
      name={props.name}
      small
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
      <If when={props.shape} else={
        <If when={props.icon} else={<Text style={[L.ui("size", "700"), { fontSize: 18, lineHeight: 22, color: ink() }]}>{props.text ?? ""}</Text>}>
          {(icon) => <Icon name={icon()} size={18} colour={ink()} />}
        </If>
      }>
        {(shape) => <Sign shape={shape()} colour={ink()} />}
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
