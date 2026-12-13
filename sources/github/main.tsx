// GitHub: the repositories that the person added, each with its open pull requests and its last commit, beside a chat. It
// opens on what it fetched last, and fetches again when it starts and when Moyo asks. Without its token it says so: the
// token is typed in Moyo's settings, which keep it sealed.
import { signal, View } from "nsh";
import { Choice, Fresh, type Freshness, gapOut, look, Notice, onRefresh, openLink, PaneEmpty, PaneStep, Section, start, TextField } from "moyo/kit";
import { add, added, type Added, fetchRepo, type Fetched, isRepo, kept, token } from "./api";

function Repo(props: { name: string; fetched?: Fetched }) {
  return (
    <Section title={props.name}>
      <If when={props.fetched} else={<Choice quiet icon="clock" title="Not fetched yet" />}>
        {(f) => (
          <>
            <Each of={f().pulls} key={(p) => p.number}>
              {(p) => <Choice icon="git-pull-request" title={p().title} line={`#${p().number} · ${p().by}`} onPress={() => void openLink(p().url)} />}
            </Each>
            <If when={f().pulls.length === 0}>
              <Choice quiet icon="git-pull-request" title="No open pull request" />
            </If>
            <If when={f().commit}>{(c) => <Choice icon="git-branch" title={c().message} line={`Last commit · ${c().by}`} />}</If>
          </>
        )}
      </If>
    </Section>
  );
}

function GitHub() {
  const L = look();
  const auth = signal<string | undefined | null>(null);
  const repos = signal<Added[]>([]);
  const fetched = signal<ReadonlyMap<string, Fetched>>(new Map());
  const fresh = signal<Freshness>({ is: "never" });
  const typing = signal("");
  const problem = signal<string | undefined>(undefined);

  const refresh = async (pressed = false) => {
    const list = await added().catch(() => []);
    repos.set(list);
    const shown = new Map(fetched());
    for (const r of list) {
      const k = await kept(r.name);
      if (k && !shown.has(r.name)) shown.set(r.name, k);
    }
    fetched.set(shown);
    const t = await token();
    auth.set(t);
    if (!t || list.length === 0) return;
    if (pressed) fresh.set({ is: "fetching" });
    try {
      const next = new Map(fetched());
      for (const r of list) next.set(r.name, await fetchRepo(r.name, t));
      fetched.set(next);
      fresh.set({ is: "fresh", ago: "just now" });
    } catch {
      fresh.set({ is: "unreached", host: "api.github.com" });
    }
  };
  const addTyped = async () => {
    const name = typing().trim();
    if (!isRepo(name)) return problem.set("Type a repository as owner/name.");
    problem.set(undefined);
    await add(name);
    typing.set("");
    await refresh();
  };
  void refresh();
  onRefresh(() => refresh());
  return (
    <If when={auth() !== undefined} else={<PaneEmpty icon="key-round" title="GitHub needs a token" line="Type one in Moyo's settings: Extensions, then GitHub. Moyo keeps it sealed." />}>
      <PaneStep name="GitHub">
        <View style={{ gap: gapOut(L) }}>
          <Fresh state={fresh()} onRefresh={() => void refresh(true)} />
          <Each of={repos()} key={(r) => r.name}>
            {(r) => <Repo name={r().name} fetched={fetched().get(r().name)} />}
          </Each>
          <Section title="Add a repository">
            <TextField font={L.ui("size")} accessibilityLabel="Repository" value={typing()} placeholder="owner/name" onChange={typing.set} onSubmit={() => void addTyped()} />
            <If when={problem()}>{(p) => <Notice tone="error" text={p()} />}</If>
          </Section>
        </View>
      </PaneStep>
    </If>
  );
}

start(() => <GitHub />);
