// Tolkhome: the lunch picks and the week of the home site (Tolkhome Food, `api.ts`), beside a chat. It opens on what it
// fetched last, from any device of the account, and fetches again when it starts and when Moyo asks (`onRefresh`). Out of the
// home network it keeps what it holds and says that the site is out of reach. A search that the stored picks do not answer
// asks the site's catalog. A pick's page shares the pick in the chat in use.
import { signal, View } from "nsh";
import {
  CardPreview,
  chat,
  Choice,
  Fresh,
  type Freshness,
  gapOut,
  look,
  Notice,
  onRefresh,
  openLink,
  PaneEmpty,
  PaneStep,
  SearchBox,
  Section,
  shareCard,
  type SharedCard,
  start,
  Tag,
} from "moyo/kit";
import { agoOf, type Day, fetchLatest, type Kept, type Pick, search, SITE_NAME, stored } from "./api";

const card = (p: Pick): Omit<SharedCard, "from" | "icon"> => ({
  title: p.name,
  text: p.note ?? p.cuisine,
  facts: [
    { name: "Rating", value: p.rating },
    { name: "At noon", value: p.open ? "Open" : "Closed" },
    { name: "Been there", value: p.again ? "Yes" : "Not yet" },
  ],
  ...(p.url ? { link: { text: "Open on Tabelog", url: p.url } } : {}),
});

function OnePick(props: { pick: Pick; chat?: string; onBack: () => void }) {
  const L = look();
  return (
    <PaneStep
      name="Tolkhome"
      title={props.pick.name}
      onBack={props.onBack}
      main={props.chat ? { text: `Share with ${props.chat}`, word: "share", icon: "send", onPress: () => void shareCard(card(props.pick)) } : undefined}
    >
      <View style={{ gap: gapOut(L) }}>
        <CardPreview card={{ from: "Tolkhome", icon: "utensils", ...card(props.pick) }} onOpen={(url) => void openLink(url)} />
      </View>
    </PaneStep>
  );
}

/** A row of a pick. */
function PickRow(props: { pick: Pick; onPick: (p: Pick) => void }) {
  const L = look();
  return (
    <Choice
      title={props.pick.name}
      name
      quiet
      aside={props.pick.rating}
      faint={!props.pick.open}
      tags={
        <If when={props.pick.again}>
          <Tag text="again" colour={L.c().accent} />
        </If>
      }
      onPress={() => props.onPick(props.pick)}
    />
  );
}

function Listed(props: { kept?: Kept; fresh: Freshness; onRefresh: () => void; onPick: (p: Pick) => void }) {
  const L = look();
  const query = signal("");
  /** What the site's catalog answered for the query, when the stored picks did not: none while it is asked. */
  const asked = signal<{ query: string; found: Pick[] } | { query: string; failed: true } | undefined>(undefined);
  const picks = () => props.kept?.picks ?? [];
  const week = () => props.kept?.week ?? [];
  const words = () => query().trim().toLowerCase();
  const found = () => picks().filter((p) => `${p.name} ${p.cuisine}`.toLowerCase().includes(words()));
  const today = () => week().find((d: Day) => d.today);
  let pending: ReturnType<typeof setTimeout> | undefined;
  const typed = (text: string) => {
    query.set(text);
    asked.set(undefined);
    if (pending) clearTimeout(pending);
    const q = text.trim();
    if (!q || found().length > 0) return;
    // Nothing stored has that name: the site's whole catalog is asked, once the typing rests.
    pending = setTimeout(() => {
      search(q).then(
        (list) => query().trim() === q && asked.set({ query: q, found: list }),
        () => query().trim() === q && asked.set({ query: q, failed: true }),
      );
    }, 400);
  };
  const fromSite = () => {
    const a = asked();
    return a && a.query === query().trim() && "found" in a ? a.found : [];
  };
  return (
    <If
      when={picks().length > 0 || week().length > 0}
      else={<PaneEmpty icon="utensils" title="No picks yet" line={`Open Moyo on a device at home once, and Tolkhome fetches them from ${SITE_NAME}.`} />}
    >
      <PaneStep name="Tolkhome">
        <View style={{ gap: gapOut(L) }}>
          <Fresh state={props.fresh} onRefresh={props.onRefresh} />
          <If when={today()}>
            {(d) => (
              <Section title="Today">
                <Choice quiet icon="utensils" title={d().dinner || "Nothing planned"} aside="Dinner" />
              </Section>
            )}
          </If>
          <Section title={`Lunch picks · ${picks().length}`}>
            <SearchBox value={query()} onChange={typed} words="Find a restaurant" />
            <Each of={found()} key={(p) => p.name}>
              {(p) => <PickRow pick={p()} onPick={props.onPick} />}
            </Each>
            <Each of={fromSite()} key={(p) => p.name}>
              {(p) => <PickRow pick={p()} onPick={props.onPick} />}
            </Each>
            <If when={words() !== "" && found().length === 0 && asked() !== undefined && fromSite().length === 0}>
              <Notice tone="info" icon="search" text={asked() && "failed" in asked()! ? `${SITE_NAME} is out of reach from here` : "No restaurant has that name"} />
            </If>
          </Section>
          <If when={week().length > 0}>
            <Section title="This week">
              <Each of={week()} key={(d) => d.day}>
                {(d) => <Choice quiet title={d().dinner || "Nothing planned"} aside={d().today ? "Today" : d().day} first={d().today} />}
              </Each>
            </Section>
          </If>
        </View>
      </PaneStep>
    </If>
  );
}

function Tolkhome() {
  const picked = signal<Pick | undefined>(undefined);
  const inUse = signal<string | undefined>(undefined);
  const kept = signal<Kept | undefined>(undefined);
  const fresh = signal<Freshness>({ is: "fetching" });
  const agoOfKept = () => {
    const k = kept();
    return k ? agoOf(k.updated, Date.now()) : undefined;
  };
  /** Fetches again; a press says so at once, a fetch of its own keeps the line as it was until the answer. */
  const refresh = async (pressed = false) => {
    if (pressed || !kept()) fresh.set({ is: "fetching", ago: agoOfKept() });
    try {
      kept.set(await fetchLatest());
      fresh.set({ is: "fresh", ago: agoOfKept() ?? "just now" });
    } catch {
      fresh.set({ is: "unreached", host: SITE_NAME, ago: agoOfKept() });
    }
  };
  /** The chat in use beside it, asked when a pick opens: the view may have started before any chat was open. */
  const pick = (p: Pick) => {
    picked.set(p);
    void chat().then(inUse.set, () => undefined);
  };
  // What was fetched last shows first; the site is asked after.
  void stored().then((k) => {
    if (k && !kept()) {
      kept.set(k);
      fresh.set({ is: "fresh", ago: agoOf(k.updated, Date.now()) });
    }
    void refresh();
  });
  onRefresh(() => refresh());
  return (
    <If when={picked()} else={<Listed kept={kept()} fresh={fresh()} onRefresh={() => void refresh(true)} onPick={pick} />}>
      {(p) => <OnePick pick={p()} chat={inUse()} onBack={() => picked.set(undefined)} />}
    </If>
  );
}

start(() => <Tolkhome />);
