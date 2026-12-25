// The parts of the card: the words' sizes, the logo, the signs that Moyo's icons lack, and the round mark of a language.
import { Image, Text, View } from "nsh";
import { alpha, look } from "moyo/kit";
import { languageColour, type Repo } from "./repo";

export type Look = ReturnType<typeof look>;

/** The size of the card's words: a message's own, never smaller (the human, 2026-12-25, of Scryfall's card), on closer lines. */
export function words(L: Look, weight?: string) {
  const size = L.ui("size", weight);
  return { ...size, lineHeight: (Number(size.lineHeight ?? 24) * 20) / 24 };
}

/** The larger words: the name, and a number that leads. */
export function large(L: Look, by = 1) {
  const size = L.ui("over", "700");
  return { ...size, fontSize: Number(size.fontSize ?? 18) * by, lineHeight: Number(size.lineHeight ?? 28) * by * 0.88 };
}

/** The card's signs, from Lucide: the star filled (the human, 2026-12-25), and two that Moyo's icons lack (ISC license), on its grid of 24. */
const SIGNS = {
  star: "<path fill='currentColor' d='M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z'/>",
  tag: "<path d='M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z'/><circle cx='7.5' cy='7.5' r='.7'/>",
  scale: "<path d='m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z'/><path d='m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z'/><path d='M7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2'/>",
};
export type SignName = keyof typeof SIGNS;

/** A small sign beside a fact. */
export function Sign(props: { name: SignName; colour: string; size?: number }) {
  const size = props.size ?? 15;
  const shapes = () => SIGNS[props.name].replace("currentColor", props.colour);
  const src = () => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='${props.colour}' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>${shapes()}</svg>`)}`;
  return <Image src={src()} fadeDuration={0} accessibilityElementsHidden style={{ width: size, height: size, flexShrink: 0 }} />;
}

/** GitHub's own mark (Octicons, MIT license). */
export function GitHubMark(props: { size: number; colour: string }) {
  const src = () => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='${props.colour}'><path d='M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z'/></svg>`)}`;
  return <Image src={src()} fadeDuration={0} accessibilityLabel="GitHub" style={{ width: props.size, height: props.size, flexShrink: 0 }} />;
}

/** The project's logo whole on white, or its owner's picture, in a circle for a person, or the first letter of the name where there is none. */
export function Logo(props: { repo: Repo; src?: string; size: number }) {
  const L = look();
  const radius = props.repo.person && !props.repo.logo ? props.size / 2 : Math.round(props.size * 0.22);
  const inside = props.repo.logo ? props.size * 0.84 : props.size;
  return (
    <View style={{ width: props.size, height: props.size, borderRadius: radius, overflow: "hidden", flexShrink: 0, alignItems: "center", justifyContent: "center", backgroundColor: props.src ? "#ffffff" : alpha(L.c().accent, 0.2) }}>
      <If when={props.src} else={<Text style={[large(L, props.size / 44), { color: L.c().accent }]}>{props.repo.name.slice(0, 1).toUpperCase()}</Text>}>
        {(src) => <Image src={src()} fadeDuration={0} accessibilityElementsHidden style={{ width: inside, height: inside, objectFit: props.repo.logo ? "contain" : "cover" }} />}
      </If>
    </View>
  );
}

/** "Archived", for a repository that takes no more changes. */
export function Archived() {
  const L = look();
  return (
    <View style={{ paddingHorizontal: 8, minHeight: 22, borderRadius: 7, justifyContent: "center", flexShrink: 0, backgroundColor: alpha(L.c().warning, 0.16) }}>
      <Text style={[words(L, "700"), { color: L.c().warning }]}>Archived</Text>
    </View>
  );
}

/** The round mark of a language. */
export function Dot(props: { name: string }) {
  const L = look();
  return <View style={{ width: 10, height: 10, borderRadius: 5, flexShrink: 0, backgroundColor: languageColour(props.name, L.dark()) }} />;
}
