// A champion's card in a chat: its painting, its name and its classes, and three tabs: its abilities with their numbers, one at a
// time, its base statistics, and how it does in ranked matches. On a phone a square with the face stands in for the painting, so that
// the words take the card's whole width. Everything comes in the card's props and its pictures: the component reaches nothing.
import { Image, type JSX, signal, Text, View } from "nsh";
import { alpha, cardHeight, cardPictures, HOVER, look, paneProps, Press, start } from "moyo/kit";
import { Fold, PAD, PHONE, Say, Segments, TALLEST, Tile, words } from "./draw";
import { atLevel, type ChampionCard } from "./facts";

/** What a tab takes under the name before it folds: the build down to its runes, or an ability's first lines. */
const ROOM = 224;
type Shown = "abilities" | "stats" | "build";
/** The painting keeps one size on every tab, open or not: as tall as the card's words are while they are folded. */
const ART = { width: 172, height: 345 };
/** Riot's paintings carry a dark, blurred border: this much of each side is cut. */
const BORDER = 0.05;

/** A statistic as it is written: a speed with its decimals, the rest whole. */
const written = (n: number): string => (n < 10 ? n.toFixed(2) : String(Math.round(n)));

function ChampionView(props: { champion: ChampionCard }) {
  const L = look();
  const c = props.champion;
  const pictures = cardPictures();
  const width = signal(0);
  const top = signal(0);
  const wide = () => width() === 0 || width() >= PHONE;
  const tabs = [
    ...(c.abilities.length > 0 ? [{ value: "abilities" as Shown, name: "Abilities" }] : []),
    ...(c.stats.length > 0 ? [{ value: "stats" as Shown, name: "Stats" }] : []),
    ...(c.build ? [{ value: "build" as Shown, name: "Build" }] : []),
  ];
  const shown = signal<Shown>(tabs[0]?.value ?? "abilities");
  const picked = signal(0);
  const ability = () => c.abilities[picked()]!;
  const most = () => TALLEST - top() - PAD * 2 - 10;

  const title = (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={[L.title("size", "700"), { color: L.c().ink, numberOfLines: 1 }]}>{c.name}</Text>
      <Say text={c.title.charAt(0).toUpperCase() + c.title.slice(1)} lines={1} />
      <Say text={[c.roles.join(", "), c.build?.role].filter((w) => !!w).join(" · ")} quiet lines={1} />
    </View>
  );

  const abilities = () => (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Each of={c.abilities} key={(a, i) => `${i}${a.name}`}>
          {(a, i) => {
            const on = () => picked() === i();
            return (
              <Press name={`${a().key}: ${a().name}`} small onPress={() => picked.set(i())} style={{ padding: 2, borderRadius: 9, borderWidth: 2, borderColor: on() ? L.c().accent : "transparent" }} hoverStyle={{ backgroundColor: alpha(L.c().ink, HOVER) }}>
                <Tile name={a().key} size={34} sheet={c.icons} pictures={pictures} index={a().icon} />
              </Press>
            );
          }}
        </Each>
      </View>
      <View>
        <Text style={[words(L, "700"), { color: L.c().ink }]}>
          <Text style={{ color: L.c().accent }}>{ability().key === "P" ? "Passive  " : `${ability().key}  `}</Text>
          <Text>{ability().name}</Text>
        </Text>
        <If when={ability().cooldown}>{(cooldown) => <Say text={`Cooldown ${cooldown()}${/[a-z]/.test(cooldown()) ? "" : " s"}`} quiet />}</If>
        <If when={ability().cost}>{(cost) => <Say text={`Cost ${cost()}`} quiet />}</If>
      </View>
      <Each of={ability().levels} key={(l, i) => `${i}${l.name}`}>
        {(l) => (
          <View>
            <Say text={l().name} quiet />
            <Say text={l().value} bold />
          </View>
        )}
      </Each>
      <Each of={ability().text.split("\n")} key={(line, i) => `${i}${line}`}>
        {(line) => <Say text={line()} />}
      </Each>
    </View>
  );

  const stats = () => (
    <View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }} />
        <Say text="Level 1" quiet right width={64} lines={1} />
        <Say text="Level 18" quiet right width={72} lines={1} />
      </View>
      <Each of={c.stats} key={(s) => s.name}>
        {(s) => (
          <View style={{ flexDirection: "row", gap: 8, paddingVertical: 1 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Say text={s().name} lines={1} />
            </View>
            <Say text={written(s().at1)} bold right width={64} lines={1} />
            <Say text={s().grows ? written(atLevel(s(), 18)) : "–"} quiet={!s().grows} right width={72} lines={1} />
          </View>
        )}
      </Each>
    </View>
  );

  const Pair = (p: { name: string; children: JSX.Element }) => (
    <View style={{ gap: 2 }}>
      <Say text={p.name} quiet />
      {p.children}
    </View>
  );
  const build = () => {
    const b = c.build!;
    const bought = [...b.items, ...(b.boots ? [b.boots] : [])];
    return (
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", paddingVertical: 6, borderRadius: 8, backgroundColor: alpha(L.c().ink, 0.05) }}>
          <Each of={[{ n: b.win, name: "wins" }, { n: b.pick, name: "picked" }, { n: b.ban, name: "banned" }]} key={(f) => f.name}>
            {(f) => (
              <View style={{ flexGrow: 1, flexBasis: 0, alignItems: "center" }}>
                <Say text={`${Math.round(f().n)}%`} bold lines={1} />
                <Say text={f().name} quiet lines={1} />
              </View>
            )}
          </Each>
        </View>
        <If when={bought.length > 0 && c.items}>
          {() => (
            <Pair name="Most bought">
              <View style={{ flexDirection: "row", gap: 4 }}>
                <Each of={bought} key={(id, i) => `${i}-${id}`}>
                  {(_, i) => <Tile name="Item" size={34} sheet={c.items} pictures={pictures} index={i()} />}
                </Each>
              </View>
            </Pair>
          )}
        </If>
        <If when={b.runes.length > 0}>{() => <Pair name="Runes"><Say text={b.runes.join(" with ")} /></Pair>}</If>
        <If when={b.skills.length > 0}>{() => <Pair name="Levels first"><Say text={b.skills.join(", then ")} /></Pair>}</If>
        <If when={b.strong.length > 0}>{() => <Pair name="Good against"><Say text={b.strong.join(", ")} /></Pair>}</If>
        <If when={b.weak.length > 0}>{() => <Pair name="Bad against"><Say text={b.weak.join(", ")} /></Pair>}</If>
      </View>
    );
  };

  return (
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ flexDirection: "row", gap: 12, padding: PAD }}
      >
        <If when={wide() && c.painting !== undefined}>
          {() => (
            <View testID="painting" style={{ width: ART.width, height: ART.height, borderRadius: 8, overflow: "hidden", alignSelf: "flex-start", flexShrink: 0 }}>
              <Image src={pictures[c.painting!]!} fadeDuration={0} accessibilityElementsHidden style={{ position: "absolute", left: `${-100 * BORDER}%`, top: `${-100 * BORDER}%`, width: `${100 + 200 * BORDER}%`, height: `${100 + 200 * BORDER}%`, objectFit: "cover" }} />
            </View>
          )}
        </If>
        <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
          <View onLayout={(e) => top.set(e.bounds.size.height)} style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <If when={!wide() || c.painting === undefined}>{() => <Tile name={c.name} size={60} src={c.square === undefined ? undefined : pictures[c.square]} zoom={1.12} />}</If>
              {title}
            </View>
            <If when={tabs.length > 1}>{() => <Segments name="The champion's views" tabs={tabs} shown={shown()} onPick={(v) => shown.set(v)} />}</If>
          </View>
          <Each of={[`${shown()}${shown() === "abilities" ? picked() : ""}`]} key={(k) => k}>
            {() => (
              <Fold room={ROOM} spare={wide() ? 0 : undefined} most={most()}>
                {shown() === "abilities" ? abilities() : shown() === "stats" ? stats() : build()}
              </Fold>
            )}
          </Each>
        </View>
      </View>
    </View>
  );
}

start(() => <ChampionView champion={paneProps() as unknown as ChampionCard} />);
