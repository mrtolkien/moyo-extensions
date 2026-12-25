// The card of a repository, kept short ("let's do Label only", the human, 2026-12-25): its logo, its name and its description, one line
// of facts, its stars large at the top right, and GitHub's mark at the bottom right. Its banner, when it has one, is drawn once: sharp
// at the right, and faded out before the words. On a narrow card the words need the whole width, so the banner is a faint blur behind them.
import { Image, type JSX, signal, Text, View } from "nsh";
import { alpha, cardHeight, cardPictures, look, paneProps, start } from "moyo/kit";
import { Archived, Dot, GitHubMark, large, Logo, Sign, words } from "./parts";
import { countWords, type Repo } from "./repo";

function Fact(props: { sign: JSX.Element; text: string; label: string; strong?: boolean; most?: `${number}%`; colour?: string }) {
  const L = look();
  return (
    <View accessibilityLabel={props.label} style={{ flexDirection: "row", alignItems: "center", gap: 5, maxWidth: props.most ?? "100%" }}>
      {props.sign}
      <Text style={[words(L, props.strong ? "700" : "600"), { color: props.strong ? L.c().ink : props.colour, flexShrink: 1, numberOfLines: 1 }]}>{props.text}</Text>
    </View>
  );
}

/** Under this width, a phone's or a narrow window's, the words take the whole card. */
const NARROW = 560;

/**
 * On a wider card, in parts of its width: how wide the sharp banner is, at the right, and how much the words leave free. The card is
 * then at least as tall as a picture twice as wide as tall, GitHub's own shape for a banner, which shows whole.
 */
const SHARP = 0.49;
const FREE = 0.45;

/** The blur of a narrow card's banner. A blurred picture fades at its borders, so it is drawn larger than its frame by twice this on each side. */
const BLUR = 24;

/** The stars, which lead: large, at the top right, on a dark ground of their own over a sharp banner. */
function Stars(props: { count: number; over: boolean }) {
  const L = look();
  return (
    <View accessibilityLabel={`${props.count} stars`} style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 0, ...(props.over ? { paddingLeft: 8, paddingRight: 10, paddingVertical: 3, borderRadius: 16, backgroundColor: OVER } : {}) }}>
      <Sign name="star" size={21} colour={L.dark() || props.over ? "#e3b341" : "#dda100"} />
      <Text style={[large(L, 1.12), { color: props.over ? "#ffffff" : L.c().ink }]}>{countWords(props.count)}</Text>
    </View>
  );
}

/** The ground of what is drawn over a sharp banner, in both themes. */
const OVER = "rgba(13, 17, 23, 0.9)";

function Card(props: { repo: Repo }) {
  const L = look();
  const r = props.repo;
  const pictures = cardPictures();
  const banner = r.banner === undefined ? undefined : pictures[r.banner];
  const width = signal(0);
  const narrow = () => width() > 0 && width() < NARROW;
  const beside = () => !!banner && !narrow();
  /** The quieter words: over a blurred banner they are nearer to the ink, to stay readable. */
  const quiet = () => (banner && !beside() ? alpha(L.c().ink, 0.88) : L.c().inkQuiet);
  const license = r.license === undefined ? "No license" : r.license === "custom" ? "Custom" : r.license;
  return (
    // The engine stretches its first view to the frame: the one inside it has the height of what it holds.
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
      >
        <If when={banner}>
          {(src) => (
            <View accessibilityElementsHidden style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, overflow: "hidden" }}>
              <If
                when={beside()}
                else={<Image src={src()} blurRadius={BLUR} fadeDuration={0} style={{ position: "absolute", left: -BLUR * 2, right: -BLUR * 2, top: -BLUR * 2, bottom: -BLUR * 2, objectFit: "cover", opacity: L.dark() ? 0.24 : 0.22 }} />}
              >
                <View style={{ position: "absolute", right: 0, width: `${SHARP * 100}%`, top: 0, bottom: 0, maskImage: "linear-gradient(to right, transparent 0%, #000 20%)" }}>
                  <Image src={src()} fadeDuration={0} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </View>
              </If>
            </View>
          )}
        </If>
        <View style={{ padding: 14, gap: 14, justifyContent: "space-between", marginRight: beside() ? `${FREE * 100}%` : 0, minHeight: beside() ? (width() * SHARP) / 2 : 0 }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Logo repo={r} src={r.banner === 0 ? undefined : pictures[0]} size={56} />
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                <View style={{ flex: 1, minWidth: 0, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 2 }}>
                  {/* On a narrow card the owner has a line of its own: beside the stars, both names do not fit on one. */}
                  <If when={narrow()}>
                    <Text style={[words(L, "500"), { color: quiet(), width: "100%", numberOfLines: 1 }]}>{r.owner}</Text>
                  </If>
                  <Text style={[large(L, 1.12), { color: L.c().ink, flexShrink: 1 }]}>
                    <If when={!narrow()}>
                      <Text style={{ ...words(L, "500"), color: quiet() }}>{`${r.owner}/`}</Text>
                    </If>
                    <Text>{r.name}</Text>
                  </Text>
                  <If when={r.archived}>{() => <Archived />}</If>
                </View>
                <If when={!beside()}>
                  <Stars count={r.stars} over={false} />
                </If>
              </View>
              <If when={r.about}>{(about) => <Text style={[words(L), { color: quiet(), numberOfLines: beside() ? 3 : 2 }]}>{about()}</Text>}</If>
            </View>
          </View>
          {/* One line: a fact that has no room, the language first, goes to a second line, which is cut. */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", height: words(L).lineHeight, overflow: "hidden", columnGap: 18, rowGap: 6, paddingRight: beside() ? 0 : 26 }}>
            <If when={r.release}>{(release) => <Fact strong most="40%" label={`Latest release ${release().tag}`} text={release().tag} sign={<Sign name="tag" colour={L.c().success} />} />}</If>
            <Fact colour={quiet()} label={`License: ${license}`} text={license} sign={<Sign name="scale" colour={quiet()} />} />
            <If when={r.language}>{(l) => <Fact colour={quiet()} label={`Written in ${l()}`} text={l()} sign={<Dot name={l()} />} />}</If>
          </View>
        </View>
        <If when={beside()}>
          <View style={{ position: "absolute", right: 8, top: 8 }}>
            <Stars count={r.stars} over />
          </View>
        </If>
        <View style={{ position: "absolute", right: beside() ? 8 : 14, bottom: beside() ? 8 : 14, padding: beside() ? 5 : 0, borderRadius: 15, backgroundColor: beside() ? OVER : undefined }}>
          <GitHubMark size={20} colour={beside() ? "#ffffff" : quiet()} />
        </View>
      </View>
    </View>
  );
}

start(() => <Card repo={paneProps() as unknown as Repo} />);
