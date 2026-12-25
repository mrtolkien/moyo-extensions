// The ranking of the top division (banzuke), laid out as the printed one: each rank in the middle, its east on the left and its
// west on the right, the highest first. The titled ranks (san'yaku) come first and larger, each wrestler with his home under his name;
// two tabs hold the maegashira. Everything comes in the card's props and pictures: the component reaches nothing.
import { cardHeight, alpha, look, paneProps, start } from "moyo/kit";
import { signal, Text, View } from "nsh";
import { type Banzuke, daysWords, groupsOf, type Man, type Row } from "./facts";
import { type Lang, rankName, WORDS } from "./japanese";
import { DrawnName, HALF, large, Lists, ListTabs, Photo, ROOMY, words } from "./parts";

/** The tallest list, in points: nine maegashira. */
const MOST = 324;

/** The width from which a titled rank is spelled out between two long names; below it, its first letter, as in the matches. */
const SPELLED = 476;

/** A rank: its two photos at the edges, and between them the two names, with the rank in the middle. */
function RankRow(props: { row: Row; lang: Lang; first: boolean; wide: boolean; roomy: boolean }) {
  const L = look();
  const r = props.row;
  const titled = r.rank !== "Maegashira";
  const ja = props.lang === "ja";
  // Kanji are short enough for a phone to spell every rank out.
  const rank = () => (ja ? rankName(r.rank, r.number) : !titled ? `M${r.number}` : props.wide ? r.rank : r.rank.charAt(0));
  const size = () => (titled ? (props.wide ? 48 : 36) : props.wide ? 30 : 28);
  const photo = (m: Man | undefined) => (
    <If when={m} else={<View style={{ width: size() }} />}>
      {(man) => <Photo at={man().photo} name={man().name} size={size()} />}
    </If>
  );
  const name = (m: Man | undefined, align: "left" | "right") => (
    <If when={m?.drawn} else={<Text style={[words(L, titled ? "700" : "600"), { color: L.c().ink, textAlign: align, numberOfLines: 1 }]}>{m?.name ?? ""}</Text>}>
      {(drawn) => (
        <View style={{ alignSelf: titled ? (align === "right" ? "flex-end" : "flex-start") : "center" }}>
          <DrawnName drawn={drawn()} height={titled ? (props.wide ? 30 : 26) : 24} colour={L.c().ink} />
        </View>
      )}
    </If>
  );
  const home = (m: Man | undefined, align: "left" | "right", style: object = {}) => <Text style={[words(L), { color: L.c().inkQuiet, textAlign: align, numberOfLines: 1 }, style]}>{m?.from ?? ""}</Text>;
  const said = (m: Man | undefined, at: string) => (ja ? (m ? `${at}、${m.name}、${m.from}、${m.stable}部屋` : `${at}、なし`) : m ? `${at}, ${m.name}, from ${m.from}, ${m.stable} stable` : `${at}, nobody`);
  return (
    <View
      accessible
      accessibilityLabel={ja ? `${rank()}、${said(r.east, "東")}。${said(r.west, "西")}` : `${r.rank}${titled ? "" : ` ${r.number}`}: ${said(r.east, "east")}; ${said(r.west, "west")}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 8, height: titled ? 64 : 36, borderTopWidth: props.first ? 0 : 1, borderColor: alpha(L.c().ink, 0.08) }}
    >
      {photo(r.east)}
      <If
        when={titled}
        else={
          <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 4 }}>
            <View style={[HALF, { flexDirection: "row", gap: 8 }]}>
              {name(r.east, "left")}
              <If when={props.roomy}>{() => home(r.east, "left", HALF)}</If>
            </View>
            <Text style={[words(L, "700"), { minWidth: 34, color: L.c().accent, textAlign: "center", numberOfLines: 1 }]}>{rank()}</Text>
            <View style={[HALF, { flexDirection: "row", gap: 8, justifyContent: "flex-end" }]}>
              <If when={props.roomy}>{() => home(r.west, "right", HALF)}</If>
              {name(r.west, "right")}
            </View>
          </View>
        }
      >
        {() => (
          <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 4 }}>
            <View style={HALF}>
              {name(r.east, "left")}
              {home(r.east, "left")}
            </View>
            <Text style={[words(L, "700"), { color: L.c().accent, flexShrink: 0, textAlign: "center", numberOfLines: 1 }]}>{rank()}</Text>
            <View style={HALF}>
              {name(r.west, "right")}
              {home(r.west, "right")}
            </View>
          </View>
        )}
      </If>
      {photo(r.west)}
    </View>
  );
}

function Rows(props: { rows: Row[]; lang: Lang; wide: boolean; roomy: boolean }) {
  return (
    <View>
      {props.rows.map((row, i) => (
        <RankRow row={row} lang={props.lang} first={i === 0} wide={props.wide} roomy={props.roomy} />
      ))}
    </View>
  );
}

function BanzukeCard(props: { banzuke: Banzuke }) {
  const L = look();
  const b = props.banzuke;
  const lang = b.lang ?? "en";
  const W = WORDS[lang];
  const groups = groupsOf(b.rows, lang);
  const shown = signal(0);
  const width = signal(0);
  const wide = () => width() >= SPELLED;
  return (
    // The engine stretches its first view to the frame: the one inside it has the height of what it holds.
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ padding: 12, gap: 8 }}
      >
        <View>
          <Text style={[large(L), { color: L.c().ink, numberOfLines: 1 }]}>{lang === "ja" ? `${b.basho} 番付` : `Banzuke, ${b.basho}`}</Text>
          <Text style={[words(L), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{daysWords(b.from, b.to, lang)}</Text>
        </View>
        <ListTabs label={W.ranks} names={groups.map((g) => g.name)} shown={shown()} onPick={(at) => shown.set(at)} />
        <View accessibilityElementsHidden style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={[words(L, "600"), { color: L.c().inkFaint }]}>{W.east}</Text>
          <Text style={[words(L, "600"), { color: L.c().inkFaint }]}>{W.west}</Text>
        </View>
        <Lists shown={shown()} most={MOST} lists={groups.map((g) => () => <Rows rows={g.rows} lang={lang} wide={wide()} roomy={width() >= ROOMY} />)} />
      </View>
    </View>
  );
}

start(() => <BanzukeCard banzuke={paneProps() as unknown as Banzuke} />);
