// A match, drawn: the player that it is shown for with what they did, the two teams, and the scoreboard. The card in a chat and the
// pane of a match share it. It fetches nothing.
import { Text, View } from "nsh";
import { alpha, look } from "moyo/kit";
import { type Icons, mostDamage, PHONE, Say, TeamTable, words } from "./draw";
import { clock, dayOf, type Match, type Measure, measured, outcome, type Player, ratio, remade, short, shownFor, type Team } from "./facts";

/** The colour of a side's result: a remake has none. */
export const sideColour = (L: ReturnType<typeof look>, m: Match, won: boolean): string => (remade(m.seconds, m.queue) ? L.c().inkQuiet : won ? L.c().success : L.c().danger);

/** The head of a match: who it is shown for, how it ended, and the player's kills, deaths and assists. */
export function Head(props: { match: Match; icons: Icons; name?: boolean }) {
  const L = look();
  const m = () => props.match;
  const shown = () => shownFor(m());
  const line = () => [m().queue, m().rank].filter((t) => !!t).join(" · ");
  return (
    <If
      when={shown()}
      else={
        <View style={{ gap: 2 }}>
          <Text style={[L.title("size", "700"), { color: L.c().ink, numberOfLines: 1 }]}>{m().teams.length === 2 ? `${m().teams[0]!.kills} to ${m().teams[1]!.kills} kills` : m().queue}</Text>
          <Say text={`${line()} · ${clock(m().seconds)} · ${dayOf(m().at)}`} quiet />
        </View>
      }
    >
      {(s) => (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {props.icons.champion(s().player, 60)}
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
              <Text style={[L.title("size", "700"), { color: sideColour(L, m(), s().team.won), numberOfLines: 1, flexShrink: 1 }]}>{outcome(m(), s().team.won)}</Text>
              <Say text={clock(m().seconds)} quiet lines={1} fixed />
            </View>
            <Say text={props.name ? `${s().player.name} · ${s().player.champion}` : s().player.champion} lines={1} />
            <Say text={line()} quiet lines={2} />
          </View>
          <View accessibilityLabel={`${s().player.kills} kills, ${s().player.deaths} deaths, ${s().player.assists} assists`} style={{ alignItems: "flex-end", flexShrink: 0 }}>
            <Text style={[L.title("size", "700"), { color: L.c().ink, numberOfLines: 1, fontVariant: ["tabular-nums"] }]}>{`${s().player.kills}/${s().player.deaths}/${s().player.assists}`}</Text>
            <Say text={ratio(s().player) === "Perfect" ? "Perfect KDA" : `${ratio(s().player)} KDA`} quiet lines={1} />
          </View>
        </View>
      )}
    </If>
  );
}

/** How wide the name of a number is, between the two bars. */
const NAME = 58;
const LONG_NAME = 88;

/** What the player did beside their lane's opponent, or the average of the others: a bar on each side of each number's name. */
function Duel(props: { match: Match; player: Player; icons: Icons }) {
  const L = look();
  const say = (r: Measure, n: number) => (r.percent ? `${n}%` : short(n));
  const half = (r: Measure, mine: boolean) => {
    const [n, other] = mine ? [r.mine, r.theirs] : [r.theirs, r.mine];
    const most = Math.max(n, other);
    return (
      <View style={{ flex: 1, minWidth: 0, flexDirection: mine ? "row" : "row-reverse", alignItems: "center", gap: 8 }}>
        <Say text={say(r, n)} bold={n >= other} quiet={n < other} width={54} right={!mine} lines={1} />
        <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: alpha(L.c().ink, 0.08), flexDirection: mine ? "row-reverse" : "row", overflow: "hidden" }}>
          <View style={{ height: 8, borderRadius: 4, width: `${most > 0 ? Math.round((100 * n) / most) : 0}%`, backgroundColor: mine ? L.c().accent : alpha(L.c().ink, 0.4) }} />
        </View>
      </View>
    );
  };
  return (
    <If when={remade(props.match.seconds, props.match.queue) ? undefined : measured(props.match)}>
      {(d) => (
        <View style={{ gap: 4, padding: 10, borderRadius: 8, backgroundColor: alpha(L.c().ink, 0.05) }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 26 }}>
            {props.icons.champion(props.player, 26)}
            <Say text={props.player.champion} bold lines={1} />
            <View style={{ flex: 1 }} />
            <Say text={d().rival?.champion ?? "Average of the others"} quiet lines={1} />
            <If when={d().rival}>{(r) => props.icons.champion(r(), 26)}</If>
          </View>
          <Each of={d().rows} key={(r) => r.name}>
            {(r) => (
              <View accessibilityLabel={`${r().name}: ${say(r(), r().mine)} against ${say(r(), r().theirs)}`} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {half(r(), true)}
                <View style={{ width: d().rows.some((one) => one.percent) ? LONG_NAME : NAME, alignItems: "center" }}>
                  <Say text={r().name} quiet lines={1} />
                </View>
                {half(r(), false)}
              </View>
            )}
          </Each>
        </View>
      )}
    </If>
  );
}

/** What the player bought, and how they did beside their opponent. */
export function Deeds(props: { match: Match; player: Player; icons: Icons; items: boolean }) {
  return (
    <View style={{ gap: 10 }}>
      <If when={props.items && props.player.items.length > 0}>
        {() => (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
            <Each of={props.player.items} key={(id, i) => `${i}-${id}`}>
              {(id) => props.icons.item(id(), 34)}
            </Each>
          </View>
        )}
      </If>
      <Duel match={props.match} player={props.player} icons={props.icons} />
    </View>
  );
}

/** The champions of the two teams face to face, with their kills. */
export function Sides(props: { match: Match; icons: Icons; size: number }) {
  const L = look();
  const side = (team: Team, end: boolean) => (
    <View style={{ flex: 1, minWidth: 0, flexDirection: end ? "row-reverse" : "row", gap: 3 }}>
      <Each of={team.players} key={(p, i) => `${i}${p.name}`}>
        {(p) => props.icons.champion(p(), props.size)}
      </Each>
    </View>
  );
  const [a, b] = props.match.teams as [Team, Team];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {side(a, false)}
      <Text accessibilityLabel={`${a.kills} kills to ${b.kills}`} style={[words(L, "700"), { color: L.c().ink, fontVariant: ["tabular-nums"], flexShrink: 0 }]}>
        <Text style={{ color: sideColour(L, props.match, a.won) }}>{String(a.kills)}</Text>
        <Text style={{ color: L.c().inkFaint }}> – </Text>
        <Text style={{ color: sideColour(L, props.match, b.won) }}>{String(b.kills)}</Text>
      </Text>
      {side(b, true)}
    </View>
  );
}

/** From this width the two teams stand side by side, each lane beside its opponent. */
export const BESIDE = 600;

/**
 * Every player of the match, the team of the player that it is shown for first: side by side where the width allows it, and one
 * over the other elsewhere, on two lines each when `tall`.
 */
export function Scoreboard(props: { match: Match; icons: Icons; width: number; items: boolean; tall?: boolean }) {
  const beside = () => props.width >= BESIDE;
  const tall = () => beside() || props.tall === true;
  const slots = () => (props.items && (tall() || props.width >= PHONE) ? Math.min(7, Math.max(0, ...props.match.teams.flatMap((t) => t.players.map((p) => p.items.length)))) : 0);
  const own = () => shownFor(props.match)?.team;
  const teams = () => [...props.match.teams].sort((a, b) => Number(b === own()) - Number(a === own()));
  const name = (t: Team) => {
    if (remade(props.match.seconds, props.match.queue)) return "Remake";
    if (props.match.teams.length > 2) return t.won ? "Top half" : "Bottom half";
    return t.won ? "Victory" : "Defeat";
  };
  return (
    <View style={{ flexDirection: beside() ? "row" : "column", gap: beside() ? 24 : 8 }}>
      <Each of={teams()} key={(_, i) => String(i)}>
        {(t) => (
          <View style={beside() ? { flex: 1, minWidth: 0 } : undefined}>
            <TeamTable team={t()} name={name(t())} most={mostDamage(props.match.teams)} slots={slots()} icons={props.icons} tall={tall()} width={beside() ? (props.width - 24) / 2 : props.width} />
          </View>
        )}
      </Each>
    </View>
  );
}
