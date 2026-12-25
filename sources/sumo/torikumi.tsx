// A day's matches (torikumi), the highest ranks first, with the results hidden at first ("a spoiler mode (hide results by
// default)", the human, 2026-12-25). Each reader shows them for themselves: one bout by a press on it, or all with the button. While
// a result is hidden, so is all that gives it away: the winner, the winning move, a playoff, and the records, which the site
// counts with the bout and the card draws as they stood before it. Everything comes in the card's props and pictures.
import { cardHeight, alpha, HOVER, Icon, look, paneProps, start } from "moyo/kit";
import { Image, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { before, type Bout, rankWords, record, recordName, shortRank, type Side, tabsOf, type Torikumi } from "./facts";
import { dayName, type Lang, WORDS } from "./japanese";
import { DrawnName, HALF, large, Lists, ListTabs, Photo, ROOMY, WIDE, words } from "./parts";

/** A bout's height, and the tallest list: seven bouts. */
const BOUT = 48;
const MOST = BOUT * 7;

/** A triangle that points at the winner, as the referee's fan does. */
function Fan(props: { to: "east" | "west" }) {
  const L = look();
  const src = () =>
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><path fill='${L.c().accent}' stroke='${L.c().accent}' stroke-width='2' stroke-linejoin='round' d='${props.to === "east" ? "M12 3v10L4 8z" : "M4 3v10l8-5z"}'/></svg>`)}`;
  return <Image src={src()} fadeDuration={0} accessibilityElementsHidden style={{ width: 14, height: 14 }} />;
}

/** What a screen reader says of a bout. */
function spoken(b: Bout, shown: boolean, lang: Lang): string {
  if (lang === "ja") {
    const of = (s: Side) => `${s.rank} ${s.name}`;
    if (!b.won || !shown) return `${of(b.east)} 対 ${of(b.west)}${b.won ? "。結果を表示" : ""}`;
    return `${of(b[b.won])}の勝ち${b.by ? `、${b.by}` : ""}。相手は${of(b.won === "east" ? b.west : b.east)}`;
  }
  const of = (s: Side) => `${s.name}, ${rankWords(s.rank)}`;
  if (!b.won) return `${of(b.east)}, against ${of(b.west)}`;
  if (!shown) return `${of(b.east)}, against ${of(b.west)}. Show the result`;
  const [winner, loser] = b.won === "east" ? [b.east, b.west] : [b.west, b.east];
  return `${of(winner)}, beat ${of(loser)}${b.by ? `, by ${b.by}` : ""}`;
}

function BoutRow(props: { bout: Bout; lang: Lang; first: boolean; shown: boolean; wide: boolean; roomy: boolean; onPress: () => void }) {
  const L = look();
  const b = props.bout;
  const ja = props.lang === "ja";
  const open = () => props.shown && !!b.won;
  const side = (at: "east" | "west") => {
    const s = () => (open() ? b[at] : before(b, at));
    const lost = () => open() && b.won !== at;
    const counts = () => (ja && props.wide ? recordName(s()) : record(s()));
    const rank = () => (props.roomy ? rankWords(s().rank) : shortRank(s().rank));
    return {
      photo: () => <Photo at={b[at].photo} name={b[at].name} size={props.wide ? 36 : 32} faint={lost()} />,
      name: () => (
        <If
          when={b[at].drawn}
          else={<Text style={[words(L, open() && !lost() ? "700" : "600"), { ...HALF, color: lost() ? L.c().inkQuiet : L.c().ink, textAlign: at === "west" ? "right" : "left", numberOfLines: 1 }]}>{b[at].name}</Text>}
        >
          {(drawn) => (
            <View style={[HALF, { flexDirection: "row", justifyContent: at === "west" ? "flex-end" : "flex-start" }]}>
              <DrawnName drawn={drawn()} height={props.wide ? 24 : 23} colour={lost() ? L.c().inkQuiet : L.c().ink} />
            </View>
          )}
        </If>
      ),
      facts: () => (
        <Text style={[words(L), { ...HALF, color: L.c().inkQuiet, textAlign: at === "west" ? "right" : "left", fontVariant: ["tabular-nums"], numberOfLines: 1 }]}>
          {at === "west" ? `${counts()}  ${rank()}` : `${rank()}  ${counts()}`}
        </Text>
      ),
    };
  };
  const fan = () => (
    <View style={{ width: 16, alignItems: "center", flexShrink: 0 }}>
      <If when={open()}>{() => <Fan to={b.won!} />}</If>
    </View>
  );
  const move = () => <If when={open() && b.by}>{(by) => <Text style={[words(L, "600"), { color: L.c().accent, flexShrink: 0, numberOfLines: 1 }]}>{by()}</Text>}</If>;
  const east = side("east");
  const west = side("west");
  return (
    <Button
      accessibilityLabel={spoken(b, props.shown, props.lang)}
      disabled={!b.won}
      onPress={() => props.onPress()}
      hoverStyle={b.won ? { backgroundColor: alpha(L.c().ink, HOVER) } : undefined}
      style={{ height: BOUT, flexDirection: "row", alignItems: "center", gap: props.wide ? 8 : 6, borderTopWidth: props.first ? 0 : 1, borderColor: alpha(L.c().ink, 0.08), cursor: b.won ? "pointer" : undefined }}
    >
      {east.photo()}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
          {east.name()}
          {/* In kanji the names are the short line and the ranks the long one, so the move goes up between the names. */}
          {ja ? move() : fan()}
          {west.name()}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          {east.facts()}
          {ja ? fan() : move()}
          {west.facts()}
        </View>
        <If when={!open()}>
          {() => (
            // Between the two sides, on the middle of the row: an eye to press, or "vs" before the bout.
            <View accessibilityElementsHidden style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
              <If when={b.won} else={<Text style={[words(L), { color: L.c().inkFaint }]}>{WORDS[props.lang].versus}</Text>}>{() => <Icon name="eye" size={16} colour={L.c().accent} />}</If>
            </View>
          )}
        </If>
      </View>
      {west.photo()}
    </Button>
  );
}

function TorikumiCard(props: { day: Torikumi }) {
  const L = look();
  const t = props.day;
  const lang = t.lang ?? "en";
  const W = WORDS[lang];
  const tabs = tabsOf(t.bouts, lang);
  const tab = signal(0);
  const width = signal(0);
  const all = signal(false);
  const some = signal<Bout[]>([]);
  const wide = () => width() >= WIDE;
  const fought = t.bouts.some((b) => b.won);
  const press = (b: Bout) => {
    // With every result shown, a press on one hides nothing: the button does.
    if (!all()) some.set(some().includes(b) ? some().filter((s) => s !== b) : [...some(), b]);
  };
  const toggle = () => {
    all.set(!all());
    some.set([]);
  };
  const rows = (bouts: Bout[], under = false) => (
    <Each of={bouts} key={(b) => `${b.east.name}/${b.west.name}`}>
      {(b) => <BoutRow bout={b()} lang={lang} first={!under && bouts[0] === b()} shown={all() || some().includes(b())} wide={wide()} roomy={width() >= ROOMY} onPress={() => press(b())} />}
    </Each>
  );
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[large(L), { color: L.c().ink, numberOfLines: 1 }]}>{lang === "ja" ? `${t.division} ${dayName(t.day)}` : `${t.division}, day ${t.day}`}</Text>
            <Text style={[words(L), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{t.on}</Text>
          </View>
          <If when={fought}>
            {() => (
              <Button
                accessibilityLabel={all() ? W.hide : W.show}
                onPress={toggle}
                hitSlop={L.finger ? { top: 6, bottom: 6 } : undefined}
                hoverStyle={{ backgroundColor: alpha(L.c().accent, 0.28) }}
                style={{ height: 32, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0, borderRadius: 8, backgroundColor: alpha(L.c().accent, 0.18), cursor: "pointer" }}
              >
                <Icon name={all() ? "eye-off" : "eye"} size={16} colour={L.c().ink} />
                <Text style={[words(L, "600"), { color: L.c().ink, numberOfLines: 1 }]}>{all() ? W.hide : W.show}</Text>
              </Button>
            )}
          </If>
        </View>
        <If when={t.bouts.length > 0} else={<Text style={[words(L), { color: L.c().ink }]}>{W.none}</Text>}>
          {() => (
            <View style={{ gap: 8 }}>
              <If when={tabs.length > 1}>{() => <ListTabs label={W.matches} names={tabs.map((g) => g.name)} shown={tab()} onPick={(at) => tab.set(at)} />}</If>
              <Lists
                shown={tab()}
                most={MOST}
                lists={tabs.map((g, i) => () => (
                  <View>
                    <If when={i === 0 && all() ? t.playoff : undefined}>
                      {(playoff) => (
                        <View>
                          <Text style={[words(L, "700"), { color: L.c().accent }]}>{W.playoff}</Text>
                          {rows(playoff())}
                          <Text style={[words(L, "700"), { color: L.c().inkQuiet, marginTop: 8 }]}>{lang === "ja" ? dayName(t.day) : `Day ${t.day}`}</Text>
                        </View>
                      )}
                    </If>
                    {rows(g.bouts)}
                  </View>
                ))}
              />
            </View>
          )}
        </If>
      </View>
    </View>
  );
}

start(() => <TorikumiCard day={paneProps() as unknown as Torikumi} />);
