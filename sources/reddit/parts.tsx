// The parts of both cards: the words' sizes, Reddit's mark and signs, a round icon, a text's blocks, and a picture in its frame.
import { Image, type JSX, signal, Text, View } from "nsh";
import { alpha, look } from "moyo/kit";
import { type Block, lengthWords, type Shown } from "./thread";

export type Look = ReturnType<typeof look>;

/** Reddit's own orange. */
export const ORANGE = "#ff4500";

/** The size of the card's words: a message's own, never smaller (the human, 2026-12-25, of Scryfall's card), on closer lines. */
export function words(L: Look, weight?: string) {
  const size = L.ui("size", weight);
  return { ...size, lineHeight: Math.round((Number(size.lineHeight ?? 24) * 21) / 24) };
}

/** The larger words of a post's title. */
export function large(L: Look) {
  const size = L.ui("over", "700");
  return { ...size, lineHeight: Math.round(Number(size.lineHeight ?? 28) * 0.88) };
}

/** Lucide's signs (ISC license), on its grid of 24, and an arrow for a vote. */
const SIGNS = {
  up: "<path fill='currentColor' stroke-width='1.6' d='M12 3.2 20.4 12.4h-4.9v7.2a1.2 1.2 0 0 1-1.2 1.2H9.7a1.2 1.2 0 0 1-1.2-1.2v-7.2H3.6Z'/>",
  down: "<path fill='currentColor' stroke-width='1.6' d='M12 20.8 3.6 11.6h4.9V4.4a1.2 1.2 0 0 1 1.2-1.2h4.6a1.2 1.2 0 0 1 1.2 1.2v7.2h4.9Z'/>",
  comments: "<path d='M7.9 20A9 9 0 1 0 4 16.1L2 22Z'/>",
  link: "<path d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71'/><path d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'/>",
  images: "<path d='M18 22H4a2 2 0 0 1-2-2V6'/><path d='m22 13-1.3-1.3a2.4 2.4 0 0 0-3.4 0L11 18'/><circle cx='12' cy='8' r='2'/><rect width='16' height='16' x='6' y='2' rx='2'/>",
  covered: "<path d='M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49'/><path d='M14.084 14.158a3 3 0 0 1-4.242-4.242'/><path d='M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143'/><path d='m2 2 20 20'/>",
  play: "<path fill='currentColor' d='M7 4.6v14.8a.8.8 0 0 0 1.2.7l12-7.4a.8.8 0 0 0 0-1.4l-12-7.4a.8.8 0 0 0-1.2.7Z'/>",
};
export type SignName = keyof typeof SIGNS;

export function Sign(props: { name: SignName; colour: string; size?: number }) {
  const size = props.size ?? 16;
  const shapes = () => SIGNS[props.name].replace("currentColor", props.colour);
  const src = () => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='${props.colour}' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>${shapes()}</svg>`)}`;
  return <Image src={src()} fadeDuration={0} accessibilityElementsHidden style={{ width: size, height: size, flexShrink: 0 }} />;
}

/** Reddit's own mark (Simple Icons, CC0). */
export function RedditMark(props: { size: number }) {
  const src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='${ORANGE}'><path d='M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z'/></svg>`)}`;
  return <Image src={src} fadeDuration={0} accessibilityLabel="Reddit" style={{ width: props.size, height: props.size, flexShrink: 0 }} />;
}

/** A community's or a person's icon, or the first letter of the name where there is none. */
export function Round(props: { src?: string; name: string; size: number }) {
  const L = look();
  return (
    <View accessibilityElementsHidden style={{ width: props.size, height: props.size, borderRadius: props.size / 2, overflow: "hidden", flexShrink: 0, alignItems: "center", justifyContent: "center", backgroundColor: props.src ? "#ffffff" : alpha(ORANGE, L.dark() ? 0.28 : 0.16) }}>
      <If when={props.src} else={<Text style={{ ...L.ui("under", "700"), fontSize: props.size * 0.52, lineHeight: props.size, color: L.dark() ? "#ffb499" : "#b03000" }}>{props.name.slice(0, 1).toUpperCase()}</Text>}>
        {(src) => <Image src={src()} fadeDuration={0} style={{ width: props.size, height: props.size, objectFit: "cover" }} />}
      </If>
    </View>
  );
}

/** A sign and its words, in the card's foot. */
export function Fact(props: { sign: JSX.Element; text: string; label: string; strong?: boolean; shrinks?: boolean }) {
  const L = look();
  return (
    <View accessibilityLabel={props.label} style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: props.shrinks ? 1 : 0, minWidth: 0 }}>
      {props.sign}
      <Text style={[words(L, props.strong ? "700" : "600"), { color: props.strong ? L.c().ink : L.c().inkQuiet, flexShrink: 1, numberOfLines: 1 }]}>{props.text}</Text>
    </View>
  );
}

/** The votes: an arrow in Reddit's orange, or one that points down for a comment that more people voted down than up. */
export function Votes(props: { score: number; text: string }) {
  const L = look();
  const down = props.score < 0;
  return <Fact strong label={`${props.score} upvotes`} text={props.text} sign={<Sign name={down ? "down" : "up"} size={17} colour={down ? (L.dark() ? "#9494ff" : "#6a5cff") : ORANGE} />} />;
}

/** The room over a block: the items of a list stand closer together than paragraphs. */
const over = (blocks: Block[], i: number): number => (i === 0 ? 0 : blocks[i]!.is === "item" && blocks[i - 1]!.is === "item" ? 2 : 7);

/** A text's blocks, about `lines` lines tall at most. A longer one ends on a whole line, which fades. */
export function Blocks(props: { blocks: Block[]; lines: number; colour: string }) {
  const L = look();
  const line = Number(words(L).lineHeight);
  const heights = signal<number[]>([]);
  /** How much of the text shows, or none for all of it, once each block said its height. */
  const cut = (): number | undefined => {
    const all = heights();
    let left = props.lines * line;
    let shown = 0;
    for (let i = 0; i < props.blocks.length; i++) {
      const tall = all[i];
      if (tall === undefined) return props.lines * line;
      const room = over(props.blocks, i);
      if (room + tall > left + 1) {
        const whole = Math.floor((left - room) / line);
        return whole > 0 ? shown + room + whole * line : shown;
      }
      shown += room + tall;
      left -= room + tall;
    }
    return undefined;
  };
  const fade = (most: number) => `linear-gradient(to bottom, #000 ${Math.round((1 - line / most) * 100)}%, rgba(0, 0, 0, 0.3) 100%)`;
  return (
    <View style={cut() === undefined ? {} : { height: cut(), overflow: "hidden", maskImage: fade(cut()!) }}>
      <View style={{ flexShrink: 0 }}>
        <Each of={props.blocks} key={(_, i) => i}>
          {(b, i) => (
            <View
              onLayout={(e) => {
                const at = typeof i === "function" ? i() : i;
                const tall = e.bounds.size.height;
                if (Math.abs((heights()[at] ?? -1) - tall) > 0.5) heights.set(props.blocks.map((_, n) => (n === at ? tall : heights()[n]!)));
              }}
              style={{
                flexShrink: 0,
                marginTop: over(props.blocks, typeof i === "function" ? i() : i),
                ...(b().is === "quote" ? { borderLeftWidth: 3, borderLeftColor: alpha(L.c().ink, 0.22), paddingLeft: 10 } : {}),
                ...(b().is === "item" ? { flexDirection: "row", gap: 7 } : {}),
                ...(b().is === "code" ? { backgroundColor: alpha(L.c().ink, 0.09), borderRadius: 6, paddingHorizontal: 9, paddingVertical: 5 } : {}),
              }}
            >
              {/* An item's mark stands alone, so that its second line starts under its words. */}
              <If when={b().is === "item"}>
                <Text style={[words(L), { color: props.colour, flexShrink: 0 }]}>{b().text.split(" ", 1)[0]!}</Text>
              </If>
              <Text style={[words(L, b().is === "title" ? "700" : undefined), { color: b().is === "quote" ? L.c().inkQuiet : props.colour }, b().is === "code" ? { fontFamily: "monospace" } : {}, b().is === "item" ? { flex: 1 } : {}]}>{b().is === "item" ? b().text.slice(b().text.indexOf(" ") + 1) : b().text}</Text>
            </View>
          )}
        </Each>
      </View>
    </View>
  );
}

/** The words over a picture, on a dark ground of their own in both themes. */
function Over(props: { sign: SignName; text: string }) {
  const L = look();
  return (
    <View style={{ position: "absolute", right: 8, bottom: 8, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, backgroundColor: "rgba(0, 0, 0, 0.72)" }}>
      <Sign name={props.sign} size={13} colour="#ffffff" />
      <Text style={[L.ui("under", "700"), { color: "#ffffff" }]}>{props.text}</Text>
    </View>
  );
}

/** The blur behind a picture. A blurred picture fades at its borders, so it is drawn larger than its frame by twice this on each side. */
const BLUR = 24;

/** The post's picture, `most` points tall at most. One that is taller stands whole on a blur of itself, as Reddit draws it. */
export function Framed(props: { src: string; shown: Shown; width: number; most: number }) {
  // YouTube puts its wide videos in a picture of 4:3, between two black bars.
  const ratio = () => (props.shown.barred ? 16 / 9 : Math.max(0.1, props.shown.ratio));
  const height = () => Math.round(Math.min(props.most, props.width / ratio()));
  // One that is nearly as wide as the card fills it: thin strips at its sides would look like a fault.
  const wide = () => Math.round(height() * ratio());
  const beside = () => wide() < props.width * 0.88;
  return (
    <View style={{ height: height(), borderRadius: 10, overflow: "hidden", alignItems: "center", backgroundColor: "#000000" }}>
      <If when={beside()}>
        <Image src={props.src} blurRadius={BLUR} fadeDuration={0} accessibilityElementsHidden style={{ position: "absolute", left: -BLUR * 2, right: -BLUR * 2, top: -BLUR * 2, bottom: -BLUR * 2, objectFit: "cover", opacity: 0.55 }} />
      </If>
      <Image src={props.src} fadeDuration={0} accessibilityLabel={props.shown.video === undefined ? "The picture of the post" : "The first image of the video"} style={{ width: beside() ? wide() : props.width, height: height(), objectFit: "cover" }} />
      <If when={props.shown.video !== undefined}>
        <View accessibilityElementsHidden style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0, 0, 0, 0.62)" }}>
            <Sign name="play" size={24} colour="#ffffff" />
          </View>
        </View>
      </If>
      <If when={props.shown.video}>{(seconds) => <Over sign="play" text={lengthWords(seconds())} />}</If>
      <If when={props.shown.of}>{(of) => <Over sign="images" text={`1 of ${of()}`} />}</If>
    </View>
  );
}
