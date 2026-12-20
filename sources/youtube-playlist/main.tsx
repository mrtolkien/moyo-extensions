// YouTube playlist: it adds the YouTube videos that someone sends in a chat to a playlist of the person's, one playlist for
// each chat that they turned on, and its pane beside a chat is about that chat alone. It draws no card. Moyo runs this file
// hidden for each YouTube link of a chat ticked for it (`onLinks`), while Moyo is open on one of the person's devices: it
// adds the video unless the playlist holds it, and says that it handled the link, so that no other device adds it again.
import { signal, Text, View } from "nsh";
import { askChat, Button, Choice, chatInUse, Fresh, linkChats, look, onLinks, openLink, PaneEmpty, PaneStep, records, Section, start, Switch } from "moyo/kit";
import { addOnce, type DeviceCode, deviceCode, newPlaylist, type Playlist, playlists, poll, Refused, signedIn, type Video, videoOf, videos } from "./google";

/** The playlist of each chat, by the chat's name. */
const chosen = records<{ id: string; title: string }>("playlists");
/**
 * The videos that wait to be added, by video, with the chats that sent each: the person was signed out (`signIn`), or a chat had
 * no playlist yet (`playlist`). The link counts as handled, so that no device runs it again: the pane adds them once it can.
 */
const waiting = records<{ chats: string[]; why: "signIn" | "playlist" }>("waiting");

/** Keeps the video `video` of the chat `chat` for later, beside the other chats that sent it: the link is handled once it is kept. */
const keepFor = async (video: string, chat: string, why: "signIn" | "playlist"): Promise<boolean> => {
  try {
    const was = await waiting.get(video);
    const chats = [...new Set([...(was?.chats ?? []), chat])];
    await waiting.put(video, { chats, why: was?.why === "signIn" ? "signIn" : why });
    return true;
  } catch {
    return false;
  }
};

onLinks(async (link) => {
  // A video that the person sent is theirs: the playlist holds what others send.
  if (link.mine) return true;
  const video = videoOf(link.url);
  if (!video) return true;
  const playlist = await chosen.get(link.chat);
  if (!playlist) return keepFor(video, link.chat, "playlist");
  try {
    await addOnce(playlist.id, video);
    return true;
  } catch (error) {
    // Signed out: the video waits, and the pane says how many. A quota spent: the link waits for a later run.
    return error instanceof Refused && error.why === "signIn" ? keepFor(video, link.chat, "signIn") : false;
  }
});

/**
 * Adds the videos that wait to the playlists of their chats that have one: once the person signed in again, or picked a playlist. A
 * video that YouTube refuses (deleted, or private) is dropped; signed out again, or a quota spent, the rest waits, and so does a
 * video whose playlist YouTube cannot see yet.
 */
async function addWaiting(): Promise<void> {
  for (const { key, value } of await waiting.list()) {
    const left: string[] = [];
    for (const chat of value.chats) {
      const playlist = await chosen.get(chat);
      if (!playlist) {
        left.push(chat);
        continue;
      }
      try {
        await addOnce(playlist.id, key);
      } catch (error) {
        // A playlist that YouTube cannot see yet (just made) keeps the video for this chat, and the others go on.
        if (error instanceof Refused && error.why === "notFound") left.push(chat);
        else if (error instanceof Refused && error.why !== "other") return;
      }
    }
    await (left.length ? waiting.put(key, { ...value, chats: left }) : waiting.remove(key));
  }
}

/** The sign-in: a code to enter at Google's page, then polls until the person entered it. */
function SignIn(props: { onDone: () => void; again?: number }) {
  const L = look();
  const code = signal<DeviceCode | undefined>(undefined);
  const problem = signal<string | undefined>(undefined);
  const start = async () => {
    problem.set(undefined);
    try {
      const c = await deviceCode();
      code.set(c);
      let every = c.every;
      const next = () =>
        setTimeout(async () => {
          if (Date.now() > c.until) return code.set(undefined);
          const polled = await poll(c).catch(() => "waiting" as const);
          if (polled === "done") return props.onDone();
          if (polled === "refused" || polled === "expired") return code.set(undefined), problem.set("Google did not sign you in. Try again.");
          if (polled === "slower") every += 5;
          next();
        }, every * 1000);
      next();
    } catch (error) {
      problem.set(error instanceof Error ? error.message : String(error));
    }
  };
  const line = () => (props.again ? `Sign in again to add ${props.again === 1 ? "1 video" : `${props.again} videos`}.` : "Then the videos sent in this chat can go to a playlist of yours.");
  return (
    <If
      when={code()}
      else={<PaneEmpty icon="play" title={props.again ? "Sign in to YouTube again" : "Sign in to YouTube"} line={problem() ?? line()} action={{ text: "Sign in to YouTube", icon: "user", onPress: () => void start() }} />}
    >
      {(c) => (
        <PaneStep name="Sign in to YouTube">
          <View style={{ gap: 12, padding: 4 }}>
            <Text style={[L.ui("size"), { color: L.c().ink }]}>Enter this code at google.com/device, on any device:</Text>
            <Text testID="device-code" style={[L.ui("over", "700"), { color: L.c().ink, letterSpacing: 2 }]}>{c().user}</Text>
            <Button kind="main" text="Open google.com/device" onPress={() => void openLink(c().url)} />
            <Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>This pane goes on by itself once Google says that the code was entered.</Text>
          </View>
        </PaneStep>
      )}
    </If>
  );
}

/** The pane for the chat in use alone. */
function Pane() {
  const L = look();
  const ready = signal<boolean | undefined>(undefined);
  const ticked = signal<string[]>([]);
  const playlist = signal<{ id: string; title: string } | undefined>(undefined);
  const list = signal<Video[] | undefined>(undefined);
  const picking = signal<Playlist[] | undefined>(undefined);
  const again = signal(0);
  const fetched = signal<number | undefined>(undefined);
  const problem = signal<string | undefined>(undefined);
  // Moyo's question about this chat's links is answered on a page of its own, later: while it waits, the pane says so and looks again.
  const asking = signal(false);
  let round = 0;
  const chat = () => chatInUse();
  const on = () => (chat() ? ticked().includes(chat()!) : false);
  const load = async () => {
    ready.set(await signedIn());
    ticked.set(await linkChats());
    if (ready()) await addWaiting().catch(() => undefined);
    again.set((await waiting.list()).filter((w) => w.value.why === "signIn").length);
    const name = chat();
    playlist.set(name ? await chosen.get(name) : undefined);
    const p = playlist();
    if (p && ready()) {
      list.set(await videos(p.id).catch((error: unknown) => (problem.set(error instanceof Error ? error.message : String(error)), list())));
      fetched.set(Date.now());
    }
  };
  void load();
  // Signed in: the videos kept for a sign-in wait now for their playlist alone, and the pane goes on.
  const signedInAgain = async () => {
    for (const { key, value } of await waiting.list().catch(() => [])) if (value.why === "signIn") await waiting.put(key, { ...value, why: "playlist" }).catch(() => undefined);
  };
  /** Opens Moyo's question. `askChat` returns when the page opens, not when the person answers: look again each second for two minutes. */
  const ask = async () => {
    const mine = ++round;
    asking.set(true);
    const was = on();
    try {
      await askChat();
      for (let i = 0; i < 120 && round === mine; i++) {
        await new Promise((done) => setTimeout(done, 1000));
        if (round !== mine) return;
        ticked.set(await linkChats().catch(() => ticked()));
        if (on() !== was) break;
      }
    } catch {
      // A press that Moyo refused: nothing to wait for.
    }
    if (round === mine) {
      asking.set(false);
      await load();
    }
  };
  const pick = async () => {
    picking.set(await playlists().catch(() => []));
  };
  const keep = async (p: { id: string; title: string }, made = false) => {
    const name = chat();
    if (!name) return;
    await chosen.put(name, { id: p.id, title: p.title });
    picking.set(undefined);
    // A playlist that was just made is empty, and YouTube may not see it for a second: the pane shows it so until it lists it.
    if (made) {
      list.set([]);
      fetched.set(Date.now());
      problem.set(undefined);
    }
    void load();
  };
  return (
    <If when={ready() !== undefined}>
      <If when={ready() && again() === 0} else={<SignIn again={again() || undefined} onDone={() => void signedInAgain().then(load)} />}>
        <If when={chat()} else={<PaneEmpty icon="messages-square" title="Open a chat" line="This pane is about the chat beside it." />}>
          {(name) => (
            <PaneStep name="YouTube playlist">
              <View style={{ gap: 16 }}>
                <Choice
                  icon="play"
                  title={`Add ${name()}'s videos to a playlist`}
                  line={asking() ? "Waiting for your OK in Moyo's settings" : on() ? "Each YouTube link sent in this chat" : "Needs your OK to see this chat's YouTube links"}
                  onPress={() => void ask()}
                  end={<Switch name={`Add ${name()}'s videos to a playlist`} checked={on()} onChange={() => void ask()} />}
                />
                <If when={on()}>
                  <Choice icon="list" title={playlist()?.title ?? "Pick a playlist"} line={playlist() ? "Playlist · private" : "One of yours, or a new one"} onPress={() => void pick()} />
                  <If when={picking()}>
                    {(lists) => (
                      <Section title="Your playlists">
                        <Choice icon="plus" title="New playlist" line={`From ${name()}`} onPress={() => void newPlaylist(`From ${name()}`).then((p) => keep(p, true))} />
                        <Each of={lists()} key={(p) => p.id}>
                          {(p) => <Choice icon="list" title={p().title} line={`${p().count} videos`} onPress={() => void keep(p())} />}
                        </Each>
                      </Section>
                    )}
                  </If>
                  <If when={playlist() && list()}>
                    {(items) => (
                      <>
                        <Fresh state={{ is: "fresh", ago: fetched() ? "just now" : "" }} onRefresh={() => void load()} />
                        <Section title="In the playlist">
                          <Each of={items()} key={(v) => v.id}>
                            {(v) => <Text style={[L.ui("size"), { color: L.c().ink, numberOfLines: 2 }]}>{v().title}</Text>}
                          </Each>
                          <Button kind="link" text="Open on YouTube" onPress={() => void openLink(`https://www.youtube.com/playlist?list=${playlist()!.id}`)} />
                        </Section>
                      </>
                    )}
                  </If>
                </If>
                <If when={problem()}>{(p) => <Text style={[L.ui("under"), { color: L.c().danger }]}>{p()}</Text>}</If>
              </View>
            </PaneStep>
          )}
        </If>
      </If>
    </If>
  );
}

start(() => <Pane />);
