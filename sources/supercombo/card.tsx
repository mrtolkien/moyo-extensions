// A move in a chat. First its name at the left, and in the corner whose it is: the character's portrait and the game's logo, as tall as the
// name's line. Under it the move's picture, with its input and its numbers beside it. Then the bar of its frames, and with the arrow
// that ends the first line everything else that the wiki records of it, with the names of the character and the game in full, and the wiki's credit, which the link
// under each card names too. A press on the picture shows its hitboxes; a GIF moves,
// and a press holds it. No word is smaller than a message's. The component reaches nothing: the values and the pictures come with the card.
import { Image, Scroll, signal, Text, View } from "nsh";
import { alpha, cardHeight, cardPictures, HOVER, Icon, look, paneProps, Press, start } from "moyo/kit";
import { placed } from "./faces";
import { type CardMedia, type CardProps, titleOf } from "./moves";
import { DrawnInput, drawable, FrameBar, Facts, factsOf, fitted, drawnParts, LogoPlate, Moving, Notes, Numbers, widthOf, words } from "./parts";

/** Under this width a card is a phone's, and its picture is smaller. */
const NARROW = 520;
/** The height of the first line: the name's, the portrait's and the logo's. */
const TOP = 32;
/** The width of the arrow that opens the rest: it ends the first line, so that it takes no line of its own. */
const ARROW = 28;

/** The picture's column: at most this wide and this tall. */
const pictureRoom = (width: number) => (width < NARROW ? { width: Math.min(130, Math.round((width - 36) * 0.3)), height: 104 } : { width: 200, height: 112 });

function Shown(props: { media: CardMedia[]; pictures: string[]; width: number; name: string }) {
  const L = look();
  const at = signal(0);
  const paused = signal(false);
  const one = () => props.media[Math.min(at(), props.media.length - 1)]!;
  const several = () => props.media.length > 1;
  // One box for all the pictures, so that nothing moves when they change.
  const sizes = () => props.media.map((m) => fitted(m.width, m.height, pictureRoom(props.width)));
  const box = () => ({ width: Math.max(...sizes().map((s) => s.width)), height: Math.max(...sizes().map((s) => s.height)) });
  const size = () => sizes()[Math.min(at(), props.media.length - 1)]!;
  const other = () => props.media[(at() + 1) % props.media.length]!;
  const act = () => (several() ? (other().is === "boxes" ? "Hitboxes" : "Picture") : paused() ? "Play" : "Pause");
  const press = () => (several() ? at.set((at() + 1) % props.media.length) : paused.set(!paused()));
  const picture = () => (
    <View style={{ width: box().width, height: box().height, alignItems: "center", justifyContent: "center", borderRadius: 8, overflow: "hidden", backgroundColor: alpha(L.c().ink, 0.05) }}>
      <If
        when={one().ms}
        else={<Image src={props.pictures[one().at]!} fadeDuration={0} accessibilityLabel={`${props.name}${one().is === "boxes" ? ", its hitboxes" : ""}`} style={{ width: size().width, height: size().height, objectFit: "contain" }} />}
      >
        {() => (
          // Made anew for each picture, so that the next one starts at its first frame.
          <Each of={[one()]} key={(m) => String(m.at)}>
            {(m) => <Moving src={props.pictures[m().at]!} width={size().width} height={size().height} ms={m().ms ?? []} paused={paused()} name={`${props.name}${m().is === "boxes" ? ", its hitboxes" : ""}`} />}
          </Each>
        )}
      </If>
    </View>
  );
  return (
    <If when={several() || one().ms} else={picture()}>
      {() => (
        <Press name={act()} onPress={press} style={{ borderRadius: 8 }}>
          {picture()}
          {/* On a phone's small picture the word would hide half of the move: it stands under it. */}
          <If when={props.width < NARROW} else={
            <View style={{ position: "absolute", right: 4, bottom: 4, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 6, backgroundColor: "rgba(12, 13, 16, 0.78)" }}>
              <Text style={[words(L, "600"), { color: "#ffffff" }]}>{act()}</Text>
            </View>
          }>
            {() => <Text style={[words(L, "600"), { color: L.c().accent, textAlign: "center", paddingTop: 3, numberOfLines: 1 }]}>{act()}</Text>}
          </If>
        </Press>
      )}
    </If>
  );
}

/** The width of a portrait in the first line. */
const shapeOfFace = (face: { width: number; height: number }) => Math.round(TOP * Math.min(1.5, Math.max(1, face.width / face.height)));

/** The character's portrait, as tall as the first line and in its own shape, or a square's. */
function PortraitOf(props: { src: string; face: NonNullable<CardProps["face"]>; name: string }) {
  const L = look();
  const width = shapeOfFace(props.face);
  const at = placed(props.face, { width, height: TOP }, props.face.caption);
  return (
    <View accessible accessibilityLabel={props.name} style={{ width, height: TOP, flexShrink: 0, borderRadius: 6, overflow: "hidden", backgroundColor: alpha(L.c().ink, 0.08) }}>
      <Image src={props.src} fadeDuration={0} style={{ position: "absolute", ...at, objectFit: "fill" }} />
    </View>
  );
}

export function MoveCard(props: CardProps & { pictures: string[] }) {
  const L = look();
  const width = signal(0);
  const open = signal(false);
  const move = props.move;
  // Moyo leaves out a picture that did not come, and the next ones move up: no index is sure then.
  const whole = props.count === undefined || props.count === props.pictures.length;
  const media = (whole ? (props.media ?? []) : []).filter((m) => props.pictures[m.at] !== undefined);
  const facts = factsOf(move);
  // The first line cuts a name after four lines: the open card has it in full.
  const long = titleOf(move).length > 50;
  const more = facts.length > 0 || !!move.notes || long;
  const logo = whole && props.logo && props.pictures[props.logo.at] !== undefined ? props.logo : undefined;
  const narrow = () => width() > 0 && width() < NARROW;
  const face = whole && props.face && props.pictures[props.face.at] !== undefined ? props.face : undefined;
  const game = props.short ?? props.game;
  const beside = () => (media.length > 0 ? width() - 24 - 12 - Math.max(...media.map((m) => fitted(m.width, m.height, pictureRoom(width())).width)) : width() - 24);
  /** The room of the corner: a portrait and a logo, or about as much of their names. */
  const corner = () => (face ? shapeOfFace(face) : widthOf(props.who, words(L))) + 6 + (logo ? 80 : widthOf(game, words(L)) + 16) + (more ? 6 + ARROW - 4 : 0);
  /** The input ends the name's line where both fit, as on a computer; else it stands beside the picture, over the numbers. */
  const inTop = () => {
    const drawn = drawable(move.input, props.game) ? drawnParts(move.input, props.game).length * 27 + 8 : 0;
    const written = move.input !== move.name ? widthOf(move.input, words(L)) : 0;
    return widthOf(titleOf(move), L.ui("over", "700")) + 12 + drawn + written <= width() - 24 - 12 - Math.min(corner(), (width() - 24) * 0.6);
  };
  const input = () => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 2, maxWidth: "100%" }}>
      <If when={drawable(move.input, props.game)}>{() => <DrawnInput input={move.input} game={props.game} size={24} />}</If>
      <If when={move.input !== move.name}>{() => <Text style={[words(L, "700"), { color: L.c().accent, flexShrink: 1, maxWidth: "100%" }]}>{move.input}</Text>}</If>
    </View>
  );
  // The first line stays in sight, with the arrow that closes the card, while the rest scrolls: Moyo draws no card taller than 480 points.
  const heights = signal({ top: 0, body: 0 });
  const tell = (part: "top" | "body", height: number) => {
    heights.set({ ...heights(), [part]: height });
    const { top, body } = heights();
    if (top > 0 && body > 0) cardHeight(top + body);
  };
  return (
    <View style={{ flex: 1 }}>
      <View onLayout={(e) => (width.set(e.bounds.size.width), tell("top", e.bounds.size.height))} style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8 }}>
        <View style={{ flex: 1, minWidth: 0, minHeight: TOP, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Text style={[L.ui("over", "700"), { color: L.c().ink, flexShrink: 1, numberOfLines: 4, lineHeight: Number(L.ui("over").lineHeight ?? 28) * 0.86 }]}>{titleOf(move)}</Text>
          <If when={width() > 0 && inTop()}>{() => input()}</If>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6, minHeight: TOP, maxWidth: "60%" }}>
          <If when={face} else={<Text style={[words(L, "600"), { color: L.c().ink, flexShrink: 1, numberOfLines: 1 }]}>{props.who}</Text>}>
            {(f) => <PortraitOf src={props.pictures[f().at]!} face={f()} name={props.who} />}
          </If>
          <If when={logo} else={<View accessible accessibilityLabel={props.game} style={{ height: TOP, flexShrink: 1, justifyContent: "center", paddingHorizontal: 8, borderRadius: 6, backgroundColor: alpha(L.c().ink, 0.08) }}><Text style={[words(L, "600"), { color: L.c().ink, numberOfLines: 1 }]}>{game}</Text></View>}>
            {(l) => <LogoPlate src={props.pictures[l().at]!} logo={l()} name={props.game} room={{ width: 80, height: TOP }} />}
          </If>
          <If when={more}>
            {() => (
              <Press name={open() ? "Show less" : "Show more"} expanded={open()} onPress={() => open.set(!open())} style={{ width: ARROW, height: TOP, alignItems: "center", justifyContent: "center", borderRadius: 6, marginRight: -4 }} hoverStyle={{ backgroundColor: alpha(L.c().ink, HOVER) }}>
                <Icon name={open() ? "chevron-up" : "chevron-down"} size={20} colour={L.c().accent} />
              </Press>
            )}
          </If>
        </View>
      </View>
      <Scroll style={{ flex: 1, minHeight: 0 }}>
        <View onLayout={(e) => tell("body", e.bounds.size.height)} style={{ paddingHorizontal: 12, paddingBottom: 12, gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <If when={width() > 0 && media.length > 0}>{() => <Shown media={media} pictures={props.pictures} width={width()} name={titleOf(move)} />}</If>
            <View style={{ flex: 1, minWidth: 0, gap: 6, justifyContent: "center" }}>
              <If when={width() > 0 && !inTop()}>{() => input()}</If>
              <Numbers game={props.game} move={move} across={width() > 0 && (narrow() || media.length > 0) ? beside() : undefined} />
            </View>
          </View>
          <FrameBar move={move} />
          <If when={open()}>
            {() => (
              <View style={{ gap: 10 }}>
                <If when={move.notes}>{(notes) => <Notes text={notes()} />}</If>
                <Facts facts={facts} />
                <Text style={[words(L, "600"), { color: L.c().ink }]}>{`${long ? `${titleOf(move)}\n` : ""}${props.who} · ${props.game}`}</Text>
                <Text style={[words(L), { color: L.c().inkFaint }]}>SuperCombo wiki, CC BY-SA 4.0</Text>
              </View>
            )}
          </If>
        </View>
      </Scroll>
    </View>
  );
}

start(() => <MoveCard {...paneProps<CardProps>()} pictures={cardPictures()} />);
