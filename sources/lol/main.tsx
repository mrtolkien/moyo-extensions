// LoL: the person's matches of League of Legends beside every chat, a champion or an item to look up, and a tier list. Each one
// goes in the chat as a card that a component draws. With no player yet, the pane asks for a Riot ID and finds the server that it
// plays on. A press on a match opens it in a pane (`game.tsx`).
//
// A link becomes its card too (`onLink`, in a hidden run): a match on OP.GG, an item or a champion on the official wiki, a champion
// on OP.GG or Lolalytics, and a tier list of Lolalytics.
import { type JSX, Scroll, signal, Text, View } from "nsh";
import { alpha, Button, type CardOfLink, chatInUse, gapOut, HOVER, Icon, look, Notice, onLink, onRefresh, openLink, openPane, Press, SearchBox, shareCard, start, TextField } from "moyo/kit";
import { championCard, deadline, itemCard, matchLink, tiersCard } from "./cards";
import { bare, championOf, faceOf, fetchChampions, fetchItems, itemOf, type Named, squareOf } from "./ddragon";
import { Say, Segments, tierColour, Tile } from "./draw";
import { agoOf, remade } from "./facts";
import { forgetMe, joined, keepGames, keepMe, type Kept, keptGames, keptMe } from "./kept";
import { type Ask, askOfAddress, buildOfAddress, fetchTiers, LANES, PATCHES, RANKS } from "./lolalytics";
import { fetchGames, fetchProfile, findPlayer, type Game, type Me, matchOfAddress, pageOf, type Profile, regionName, riotId } from "./opgg";
import { titleOfAddress } from "./wiki";

/** The card of a link: none for a page that shows no match, champion, item or tier list. */
export async function cardOfLink(url: string): Promise<CardOfLink | undefined> {
  const by = deadline();
  const match = matchOfAddress(url);
  if (match) return matchLink(match.game, match.me, by);
  const ask = askOfAddress(url);
  if (ask) return tiersCard(ask, undefined, by);
  const title = titleOfAddress(url);
  // A champion's page has pages under it: "Ahri/Patch history" is still about Ahri.
  const short = title?.split("/")[0] ?? buildOfAddress(url) ?? /^https:\/\/(?:www\.)?op\.gg\/lol\/champions\/([a-z]+)(?:[/?#]|$)/.exec(url)?.[1];
  if (!short) return undefined;
  const { version, list } = await fetchChampions();
  const champion = championOf(list, short);
  if (champion) return championCard(champion, version, by);
  return title ? itemCard(title, by) : undefined;
}
onLink(async (link) => {
  const card = await cardOfLink(link.url);
  // Moyo draws the typed link under the card by itself: the card's own link to the same site would be a second one beside it.
  return card?.links ? { ...card, links: card.links.filter((l) => siteOf(l.url) !== siteOf(link.url)) } : card;
});

/** The site of an address: "op.gg" for "https://www.op.gg/lol". */
const siteOf = (url: string) => /^https?:\/\/(?:www\.)?([^/?#]+)/.exec(url)?.[1];

type Page = "matches" | "find" | "tiers";
const PAGES = [
  { value: "matches", name: "Matches" },
  { value: "find", name: "Look up" },
  { value: "tiers", name: "Tier list" },
] as const satisfies readonly { value: Page; name: string }[];

/** The version of Riot's pictures, once known. */
const version = signal<string | undefined>(undefined);
const champions = signal<Named[]>([]);
const loadNames = () =>
  fetchChampions().then(
    (c) => (version.set(c.version), champions.set(c.list)),
    () => undefined,
  );

const square = (id: number): string | undefined => {
  const v = version();
  const key = championOf(champions(), id)?.key;
  return v && key ? squareOf(v, key) : undefined;
};

/** Puts a card in the chat in use, and says what went wrong when it could not. */
function sharing() {
  const busy = signal<string | undefined>(undefined);
  const said = signal<string | undefined>(undefined);
  const share = async (what: string, make: () => Promise<CardOfLink | undefined>) => {
    if (busy()) return;
    busy.set(what);
    said.set(undefined);
    try {
      const card = await make();
      if (card) await shareCard(card);
      else said.set(`${what} has no card: its page shows nothing that Moyo can read.`);
    } catch {
      said.set(`The card of ${what} could not be made. Try again in a moment.`);
    } finally {
      busy.set(undefined);
    }
  };
  return { busy, said, share };
}

/** Where a press puts a card. */
const goesTo = (): string => (chatInUse() ? `A press puts its card in the chat with ${chatInUse()}.` : "A press puts its card in a chat that you choose.");

function Field(props: { value: string; onChange: (v: string) => void; hint: string; onSubmit: () => void }) {
  const L = look();
  return (
    <TextField
      value={props.value}
      onChange={props.onChange}
      autoCapitalize="none"
      autoCorrect={false}
      placeholder={props.hint}
      accessibilityLabel="Your Riot ID"
      font={{ ...L.ui("size"), color: L.c().ink }}
      style={[L.ui("size"), { color: L.c().ink, height: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: L.c().edge, backgroundColor: L.c().well }]}
      onSubmit={props.onSubmit}
    />
  );
}

/** With no player yet: it asks for a Riot ID, and for the server only when the name plays on several. */
function Who(props: { onFound: (who: Profile) => void }) {
  const L = look();
  const typed = signal("");
  const said = signal<string | undefined>(undefined);
  const looking = signal(false);
  const several = signal<Profile[]>([]);
  const find = async () => {
    if (looking() || typed().trim() === "") return;
    several.set([]);
    const id = riotId(typed());
    if (!id) return said.set("A Riot ID has two parts, such as “Faker#KR1”. The part after # is under your name in the game's client.");
    looking.set(true);
    said.set(undefined);
    try {
      const found = await findPlayer(id.name, id.tag);
      if (found.length === 1) props.onFound(found[0]!);
      else if (found.length > 1) several.set(found);
      else said.set(`OP.GG knows no player named “${id.name}#${id.tag}”. Check the name, or open your page on op.gg once so that it reads your matches.`);
    } catch {
      said.set("OP.GG is out of reach from here. Try again in a moment.");
    } finally {
      looking.set(false);
    }
  };
  return (
    <View style={{ gap: 12, paddingTop: 16 }}>
      <View style={{ gap: 4 }}>
        <Text style={[L.title("size", "700"), { color: L.c().ink }]}>Your matches</Text>
        <Say text="Type your Riot ID. Your last matches show here, and a press opens one with its ten players." quiet />
      </View>
      <Field value={typed()} onChange={(v) => typed.set(v)} hint="Name#TAG" onSubmit={() => void find()} />
      <View style={{ flexDirection: "row" }}>
        <Button kind="main" grow text={looking() ? "Looking on every server…" : "Show my matches"} disabled={looking()} onPress={() => void find()} />
      </View>
      <If when={said()}>{(s) => <Notice tone="warning" text={s()} />}</If>
      <If when={several().length > 0}>
        {() => (
          <View style={{ gap: 6 }}>
            <Say text="This name plays on several servers. Which one is yours?" />
            <Each of={several()} key={(p) => p.region}>
              {(p) => (
                <Press name={`${regionName(p().region)}, level ${p().level}`} word="choose" onPress={() => props.onFound(p())} style={{ flexDirection: "row", gap: 8, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 10, backgroundColor: alpha(L.c().ink, 0.06) }} hoverStyle={{ backgroundColor: alpha(L.c().ink, 0.06 + HOVER) }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Say text={regionName(p().region)} bold lines={1} />
                  </View>
                  <Say text={p().rank ? p().rank!.split(" · ")[0]! : `Level ${p().level}`} quiet lines={1} fixed />
                </Press>
              )}
            </Each>
          </View>
        )}
      </If>
    </View>
  );
}

function GameRow(props: { game: Game; now: number }) {
  const L = look();
  const g = () => props.game;
  const none = () => remade(g().seconds, g().queue);
  const colour = () => (none() ? L.c().inkFaint : g().won ? L.c().success : L.c().danger);
  const ended = () => (none() ? "Remake" : g().won ? "Won" : "Lost");
  return (
    <Press
      name={`${ended()} as ${g().champion}, ${g().kills}/${g().deaths}/${g().assists}, ${g().queue}, ${agoOf(g().at, props.now)}`}
      word="open"
      onPress={() => void openPane("game", { id: g().id, created: g().created, at: g().at }, `${g().champion} ${g().kills}/${g().deaths}/${g().assists}`).catch(() => undefined)}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingRight: 10, borderRadius: 10, overflow: "hidden", backgroundColor: alpha(colour(), L.dark() ? 0.12 : 0.1) }}
      hoverStyle={{ backgroundColor: alpha(colour(), 0.2) }}
    >
      <View style={{ width: 4, alignSelf: "stretch", marginVertical: -8, backgroundColor: colour() }} />
      <Tile name={g().champion} size={42} src={square(g().championId)} zoom={1.12} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Say text={ended()} bold colour={none() ? L.c().inkQuiet : colour()} fixed lines={1} />
          <Say text={g().champion} bold lines={1} />
        </View>
        <Say text={g().queue} quiet lines={1} />
      </View>
      <View style={{ alignItems: "flex-end", flexShrink: 0 }}>
        <Say text={`${g().kills}/${g().deaths}/${g().assists}`} bold lines={1} />
        <Say text={agoOf(g().at, props.now)} quiet lines={1} />
      </View>
    </Press>
  );
}

/** How fresh the list is, and why it is not. */
type Fresh = "never" | "fetching" | "fresh" | "unreached";

function Matches() {
  const L = look();
  /** Who the person is: none until the records answer, `null` when they said nothing yet. */
  const me = signal<Me | null | undefined>(undefined);
  const kept = signal<Kept | undefined>(undefined);
  const fresh = signal<Fresh>("never");
  const refresh = async () => {
    const who = (await keptMe().catch(() => undefined)) ?? null;
    me.set(who);
    if (!who) return kept.set(undefined);
    const before = await keptGames(who).catch(() => undefined);
    kept.set(before);
    fresh.set("fetching");
    try {
      const [profile, games] = await Promise.all([fetchProfile(who), fetchGames(who)]);
      // The player was changed while OP.GG answered: this answer is another one's.
      if (me() !== who) return;
      // The name stays as the person's record writes it: what is kept is found by it.
      const now: Kept = { profile: { ...profile, ...who }, games: joined(games, before?.games ?? []), fetched: Date.now() };
      kept.set(now);
      fresh.set("fresh");
      await keepGames(now).catch(() => undefined);
    } catch {
      if (me() === who) fresh.set("unreached");
    }
  };
  onRefresh(refresh);
  void refresh();

  const p = () => kept()?.profile;
  const games = () => kept()?.games ?? [];
  const recent = () => games().slice(0, 20).filter((g) => !remade(g.seconds, g.queue));
  const won = () => recent().filter((g) => g.won).length;
  const line = () => {
    if (fresh() === "unreached") return kept() ? `OP.GG is out of reach from here. These matches are from ${agoOf(kept()!.fetched, Date.now())}.` : "OP.GG is out of reach from here.";
    const updated = p()?.updated;
    return updated ? `OP.GG read your matches ${agoOf(updated, Date.now())}.` : fresh() === "fetching" ? "Asking OP.GG…" : "";
  };
  const choose = async (who: Profile) => {
    const { name, tag, region } = who;
    await keepMe({ name, tag, region }).catch(() => undefined);
    await refresh();
  };
  const change = async () => {
    await forgetMe().catch(() => undefined);
    kept.set(undefined);
    fresh.set("never");
    me.set(null);
  };

  return (
    <If when={me() !== undefined}>
      <If when={me()} else={<Who onFound={(who) => void choose(who)} />}>
        {(who) => (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Tile name={who().name} size={46} radius={23} src={p()?.icon && version() ? faceOf(version()!, p()!.icon!) : undefined} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[L.title("size", "700"), { color: L.c().ink, numberOfLines: 1 }]}>{who().name}</Text>
                <Say text={p()?.rank ?? (p() ? `Level ${p()!.level} · ${regionName(who().region)}` : regionName(who().region))} quiet lines={1} />
              </View>
              <Press name="Fetch again" small word="fetch" onPress={() => void refresh()} style={{ width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: alpha(L.c().ink, 0.06) }} hoverStyle={{ backgroundColor: alpha(L.c().ink, 0.06 + HOVER) }}>
                <Icon name="refresh-cw" size={17} colour={L.c().ink} />
              </Press>
            </View>
            <If when={fresh() === "unreached"}>{() => <Notice tone="warning" text={line()} />}</If>
            <If when={recent().length > 0}>
              {() => (
                <View style={{ gap: 5 }}>
                  <View style={{ flexDirection: "row", height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: L.c().danger }}>
                    <View style={{ width: `${(100 * won()) / recent().length}%`, backgroundColor: L.c().success }} />
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Say text={`${won()} won`} colour={L.c().success} />
                    <Say text={`${recent().length - won()} lost`} colour={L.c().danger} />
                  </View>
                </View>
              )}
            </If>
            <View style={{ gap: 6 }}>
              <Each of={games()} key={(g) => g.id}>
                {(g) => <GameRow game={g()} now={Date.now()} />}
              </Each>
            </View>
            <If when={games().length === 0 && fresh() === "fresh"}>
              {() => <Notice tone="info" text="OP.GG has no recent match of this player." detail="Open your page on OP.GG and press “Update” there. Your matches then show here." />}
            </If>
            <If when={fresh() === "unreached" ? "" : line()}>{(text) => <Say text={text()} quiet />}</If>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Button kind="quiet" icon="external-link" text="Update on OP.GG" onPress={() => void openLink(pageOf(who())).catch(() => undefined)} />
              <Button kind="link" text="Change player" onPress={() => void change()} />
            </View>
          </View>
        )}
      </If>
    </If>
  );
}

/** What the person looks for: champions whose name starts so first, then the names that hold it. */
export function matching<T extends { name: string }>(list: readonly T[], typed: string, most: number): T[] {
  const words = bare(typed);
  if (words === "") return [];
  const starts = (n: string) => bare(n).startsWith(words) || n.toLowerCase().split(/[\s-]+/).some((w) => bare(w).startsWith(words));
  return [...list.filter((c) => starts(c.name)), ...list.filter((c) => !starts(c.name) && bare(c.name).includes(words))].slice(0, most);
}

function Row(props: { name: string; line: string; src?: string; zoom?: number; busy: boolean; onPress: () => void }) {
  const L = look();
  return (
    <Press name={`Share ${props.name}`} word="share" onPress={() => props.onPress()} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 6, borderRadius: 10 }} hoverStyle={{ backgroundColor: alpha(L.c().ink, HOVER) }}>
      <Tile name={props.name} size={38} src={props.src} zoom={props.zoom} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Say text={props.name} bold lines={1} />
        <Say text={props.busy ? "Making its card…" : props.line} quiet lines={1} />
      </View>
      <Icon name="share-2" size={16} colour={L.c().inkFaint} />
    </Press>
  );
}

function Find() {
  const L = look();
  const typed = signal("");
  const items = signal<{ id: number; name: string; gold: number }[]>([]);
  const failed = signal(false);
  const load = () => {
    failed.set(false);
    void loadNames().then(() => champions().length === 0 && failed.set(true));
    fetchItems().then((i) => items.set(i.list), () => failed.set(true));
  };
  load();
  const { busy, said, share } = sharing();
  const foundChampions = () => matching(champions(), typed(), 8);
  const foundItems = () => matching(items(), typed(), 12);
  const group = (name: string, rows: () => JSX.Element) => (
    <View style={{ gap: 2 }}>
      <Say text={name} bold quiet />
      {rows()}
    </View>
  );
  return (
    <View style={{ gap: 12 }}>
      <SearchBox value={typed()} onChange={(v: string) => typed.set(v)} words="A champion or an item" />
      <If when={said()}>{(s) => <Notice tone="warning" text={s()} />}</If>
      <If when={failed()}>
        {() => (
          <View style={{ gap: 8 }}>
            <Notice tone="warning" text="Riot's list of champions and items is out of reach from here." />
            <Button kind="quiet" text="Try again" onPress={load} />
          </View>
        )}
      </If>
      <If when={typed().trim() !== ""} else={<Say text={`Type a name. ${goesTo()}`} quiet />}>
        <View style={{ gap: 12 }}>
          <If when={foundChampions().length > 0}>
            {() =>
              group("Champions", () => (
                <Each of={foundChampions()} key={(c) => c.key}>
                  {(c) => <Row name={c().name} line={c().roles.join(", ")} src={square(c().id)} zoom={1.12} busy={busy() === c().name} onPress={() => void share(c().name, () => championCard(c(), version()!))} />}
                </Each>
              ))
            }
          </If>
          <If when={foundItems().length > 0}>
            {() =>
              group("Items", () => (
                <Each of={foundItems()} key={(i) => i.id}>
                  {(i) => <Row name={i().name} line={i().gold ? `${i().gold} gold` : "Free"} src={version() ? itemOf(version()!, i().id) : undefined} busy={busy() === i().name} onPress={() => void share(i().name, () => itemCard(i().name))} />}
                </Each>
              ))
            }
          </If>
          <If when={!failed() && champions().length > 0 && items().length > 0 && foundChampions().length + foundItems().length === 0}>
            {() => <Say text={`No champion and no item is named “${typed().trim()}”.`} quiet />}
          </If>
        </View>
      </If>
    </View>
  );
}

/** A choice among a few words, each a pill, on as many lines as they need. */
function Pills(props: { name: string; choices: readonly (readonly [string, string])[]; value: string; onPick: (value: string) => void }) {
  const L = look();
  return (
    <View style={{ gap: 6 }}>
      <Say text={props.name} bold quiet />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Each of={[...props.choices]} key={([value]) => value}>
          {(choice) => {
            const on = () => props.value === choice()[0];
            return (
              <Press name={`${choice()[1]}${on() ? ", chosen" : ""}`} word="choose" onPress={() => props.onPick(choice()[0])} style={{ paddingVertical: L.finger ? 9 : 5, paddingHorizontal: 11, borderRadius: 9, borderWidth: 1, borderColor: on() ? alpha(L.c().accent, 0.55) : "transparent", backgroundColor: on() ? alpha(L.c().accent, 0.2) : alpha(L.c().ink, 0.06) }} hoverStyle={on() ? undefined : { backgroundColor: alpha(L.c().ink, 0.06 + HOVER) }}>
                <Say text={choice()[1]} bold={on()} quiet={!on()} lines={1} />
              </Press>
            );
          }}
        </Each>
      </View>
    </View>
  );
}

/** The ranks that the pane offers: a link of Lolalytics may name any other. */
const OFFERED = ["all", "gold_plus", "platinum_plus", "", "diamond_plus", "master_plus"];

/** The roles in one row of a sidebar: a player's short word for the longest. */
const ROLES = LANES.map(([value, name]) => ({ value, name: value === "" ? "All" : value === "support" ? "Sup" : name }));
type Listing = Awaited<ReturnType<typeof fetchTiers>>;

/** A champion of the list: a sidebar has no room for a column of each rate, so two of them stand under the name. */
function TierRow(props: { row: Listing["rows"][number]; place: number }) {
  const L = look();
  const r = () => props.row;
  const name = () => championOf(champions(), r().id)?.name ?? `Champion ${r().id}`;
  const rate = (n: number) => `${n.toFixed(1)}%`;
  return (
    <View
      accessibilityLabel={`${props.place}. ${name()}${r().lane ? `, ${r().lane}` : ""}, tier ${r().tier}: wins ${rate(r().win)}, picked ${rate(r().pick)}, banned ${rate(r().ban)}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, borderTopWidth: 1, borderColor: alpha(L.c().ink, 0.08) }}
    >
      <Tile name={name()} size={38} src={square(r().id)} zoom={1.12} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Say text={name()} bold fixed lines={1} />
          <If when={r().lane}>{(lane) => <Say text={lane()} quiet lines={1} />}</If>
          <View style={{ flex: 1 }} />
          <Say text={r().tier} bold colour={tierColour(L, r().tier)} fixed lines={1} />
          <Say text={rate(r().win)} bold right width={56} lines={1} />
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Say text={`Pick ${rate(r().pick)} · Ban ${rate(r().ban)}`} quiet lines={1} />
          <View style={{ flex: 1 }} />
          <Say text="wins" quiet fixed lines={1} />
        </View>
      </View>
    </View>
  );
}

function TierList() {
  const L = look();
  const ask = signal<Ask>({ lane: "middle", tier: "", patch: "", region: "" });
  const shown = signal<{ ask: Ask; list: Listing } | undefined>(undefined);
  const failed = signal(false);
  const choosing = signal(false);
  const { busy, said, share } = sharing();
  /** The lists that came while the tab is open, so that a choice made again shows at once. */
  const came = new Map<string, Listing>();
  const show = async (now: Ask) => {
    ask.set(now);
    failed.set(false);
    try {
      const list = came.get(JSON.stringify(now)) ?? (await fetchTiers(now));
      came.set(JSON.stringify(now), list);
      // Another choice was made while this one's page came.
      if (ask() === now) shown.set({ ask: now, list });
    } catch {
      if (ask() === now) failed.set(true);
    }
  };
  void show(ask());
  const set = (more: Partial<Ask>) => void show({ ...ask(), ...more });
  const word = (choices: typeof RANKS, value: string) => choices.find(([v]) => v === value)?.[1] ?? value;
  /** The list of another choice stays in view, pale, until the one asked for comes. */
  const late = () => shown()?.ask !== ask();
  return (
    <View style={{ gap: 12 }}>
      <Segments name="Role" tabs={ROLES} shown={ask().lane} onPick={(lane) => set({ lane })} />
      <Press name="Choose the rank and the period" word="choose" onPress={() => choosing.set(!choosing())} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 10, backgroundColor: alpha(L.c().ink, 0.06) }} hoverStyle={{ backgroundColor: alpha(L.c().ink, 0.06 + HOVER) }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Say text={`${word(RANKS, ask().tier)} · ${word(PATCHES, ask().patch)}`} lines={1} />
        </View>
        <Icon name={choosing() ? "chevron-up" : "chevron-down"} size={16} colour={L.c().inkQuiet} />
      </Press>
      <If when={choosing()}>
        {() => (
          <View style={{ gap: 12 }}>
            <Pills name="Rank" choices={RANKS.filter(([v]) => OFFERED.includes(v))} value={ask().tier} onPick={(tier) => set({ tier })} />
            <Pills name="Games of" choices={PATCHES} value={ask().patch} onPick={(patch) => set({ patch })} />
          </View>
        )}
      </If>
      <View style={{ flexDirection: "row" }}>
        <Button kind="main" grow icon="share-2" text={busy() ? "Making its card…" : chatInUse() ? `Share with ${chatInUse()}` : "Share in a chat"} disabled={!!busy() || late()} onPress={() => void share("this tier list", () => tiersCard(shown()!.ask, shown()!.list))} />
      </View>
      <If when={said()}>{(s) => <Notice tone="warning" text={s()} />}</If>
      <If when={failed()}>
        {() => (
          <View style={{ gap: 8 }}>
            <Notice tone="warning" text="Lolalytics is out of reach from here." />
            <View style={{ flexDirection: "row" }}>
              <Button kind="quiet" text="Try again" onPress={() => void show(ask())} />
            </View>
          </View>
        )}
      </If>
      <If when={!failed() && !shown()}>{() => <Say text="Asking Lolalytics…" quiet />}</If>
      <If when={failed() ? undefined : shown()}>
        {(s) => (
          <View style={{ opacity: late() ? 0.4 : 1 }}>
            <Say text={[s().list.patch, s().list.average ? `average ${s().list.average!.toFixed(1)}% wins` : undefined].filter((w) => !!w).join(" · ")} quiet lines={1} />
            <View style={{ height: 6 }} />
            <Each of={s().list.rows} key={(row, i) => `${i}-${row.id}-${row.lane ?? ""}`}>
              {(row, i) => <TierRow row={row()} place={i() + 1} />}
            </Each>
            <If when={s().list.rows.length === 0}>{() => <Say text="Lolalytics lists no champion for this choice." quiet />}</If>
          </View>
        )}
      </If>
    </View>
  );
}

function Lol() {
  const L = look();
  const page = signal<Page>("matches");
  void loadNames();
  return (
    <View style={{ flex: 1 }}>
      <Scroll style={{ flex: 1 }} contentStyle={{ padding: 14, gap: gapOut(L) }}>
        <Segments name="Pages" tabs={PAGES} shown={page()} onPick={(v) => page.set(v)} />
        <If when={page() === "matches"}>{() => <Matches />}</If>
        <If when={page() === "find"}>{() => <Find />}</If>
        <If when={page() === "tiers"}>{() => <TierList />}</If>
      </Scroll>
    </View>
  );
}

start(() => <Lol />);
