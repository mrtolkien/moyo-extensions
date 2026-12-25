// One match in a pane of its own: how it ended for the person, what they did, and the ten players with what they bought. A button
// puts it in a chat as a card. It draws the match that it kept first, then asks OP.GG when it kept none.
import { type JSX, signal, View } from "nsh";
import { Button, chatInUse, look, Notice, openLink, PaneFailed, paneProps, PaneStep, PaneWaiting, shareCard, start } from "moyo/kit";
import { matchCard } from "./cards";
import { championOf, fetchChampions, itemOf, type Named, squareOf } from "./ddragon";
import { type Icons, Tile } from "./draw";
import { type Match, shownFor } from "./facts";
import { keepMatch, keptMatch, keptMe } from "./kept";
import { fetchMatch, type Me, matchPage } from "./opgg";
import { Deeds, Head, Scoreboard } from "./score";

function GamePane() {
  look();
  const given = paneProps<{ id: string; created: string; at: number }>();
  const match = signal<Match | undefined>(undefined);
  const me = signal<Me | undefined>(undefined);
  const failed = signal(false);
  const names = signal<{ version: string; list: Named[] } | undefined>(undefined);
  const width = signal(0);
  const sharing = signal(false);
  const said = signal<string | undefined>(undefined);

  const load = async () => {
    failed.set(false);
    fetchChampions().then((c) => names.set(c), () => undefined);
    try {
      const who = await keptMe();
      me.set(who);
      const kept = await keptMatch(given.id).catch(() => undefined);
      if (kept) match.set(kept);
      // A match that was kept before the roles were asked for is asked for again.
      if (kept?.lanes !== undefined) return;
      if (!who) return void (kept || failed.set(true));
      const now = await fetchMatch(given, who);
      match.set(now);
      await keepMatch(given.id, now).catch(() => undefined);
    } catch {
      if (!match()) failed.set(true);
    }
  };
  void load();

  const icons: Icons = {
    champion: (p, size): JSX.Element => {
      const src = () => {
        const n = names();
        const key = n && championOf(n.list, p.id)?.key;
        return n && key ? squareOf(n.version, key) : undefined;
      };
      return <Tile name={p.champion} size={size} src={src()} zoom={1.12} />;
    },
    item: (id, size): JSX.Element => <Tile name="Item" size={size} src={names() ? itemOf(names()!.version, id) : undefined} />,
  };
  const share = async (pick: boolean) => {
    if (sharing()) return;
    sharing.set(true);
    said.set(undefined);
    try {
      const who = me();
      await shareCard({ ...(await matchCard(match()!, who && matchPage(given, who))), ...(pick ? { pick: true } : {}) });
    } catch {
      said.set("The card could not be made. Try again in a moment.");
    } finally {
      sharing.set(false);
    }
  };

  return (
    <PaneStep name="Match">
      <View onLayout={(e) => width.set(e.bounds.size.width)} style={{ gap: 14 }}>
        <If when={match()} else={<If when={failed()} else={<PaneWaiting what="Asking OP.GG for the match" />}><PaneFailed what="The match did not come" line="OP.GG is out of reach from here, or it no longer has this match." onRetry={() => void load()} /></If>}>
          {(m) => (
            <View style={{ gap: 14 }}>
              <Head match={m()} icons={icons} />
              <If when={shownFor(m())}>{(s) => <Deeds match={m()} player={s().player} icons={icons} items />}</If>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Button kind="main" icon="share-2" text={sharing() ? "Making the card…" : chatInUse() ? `Share with ${chatInUse()}` : "Share in a chat"} disabled={sharing()} onPress={() => void share(false)} />
                <If when={chatInUse()}>{() => <Button kind="quiet" text="Another chat" disabled={sharing()} onPress={() => void share(true)} />}</If>
                <If when={me()}>{(who) => <Button kind="link" text="See on OP.GG" onPress={() => void openLink(matchPage(given, who())).catch(() => undefined)} />}</If>
              </View>
              <If when={said()}>{(s) => <Notice tone="warning" text={s()} />}</If>
              <Scoreboard match={m()} icons={icons} width={width()} tall items />
            </View>
          )}
        </If>
      </View>
    </PaneStep>
  );
}

start(() => <GamePane />);
