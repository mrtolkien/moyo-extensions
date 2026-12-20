// YouTube playlist on a stand-in host and a stand-in network (spec US3, US4): Google's sign-in for TVs shows its code and keeps
// the sign-in as a sealed secret; a link of a ticked chat adds its video once, to the chat's playlist; the pane lists that
// playlist. The real sign-in needs the Google Cloud project of the example, which is the human's.
import { expect, open, test } from "nsh/test";
import { videoOf } from "./google";

const PLAYLIST = { id: "PLgary", title: "From Gary" };

/** A host that keeps records and secrets, as Moyo's core does, and says that the chat in use is Gary's, ticked or not. */
function host(o: { secrets?: Record<string, string>; records?: Record<string, unknown>; ticked?: string[]; link?: Record<string, unknown> } = {}) {
  const secrets = new Map(Object.entries(o.secrets ?? { "client-id": "id.apps.googleusercontent.com", "client-secret": "shh" }));
  const records = new Map<string, unknown>(Object.entries(o.records ?? {}));
  const linked: { url: string; done: boolean }[] = [];
  const ticks: number[] = [];
  return {
    secrets,
    records,
    linked,
    ticks,
    host: {
      params: o.link ? { view: "@link", link: o.link } : {},
      handlers: {
        "ext.call": (data: unknown) => {
          const call = JSON.parse(String(data)) as { kind: string; collection?: string; key?: string; value?: unknown; name?: string };
          if (call.kind === "secret") return JSON.stringify(secrets.get(call.name!) ?? null);
          if (call.kind === "secretPut") return (secrets.set(call.name!, String(call.value)), "null");
          if (call.kind === "linkChats") return JSON.stringify(o.ticked ?? []);
          const key = `${call.collection}/${call.key}`;
          if (call.kind === "get") return JSON.stringify(records.get(key) ?? null);
          if (call.kind === "put") records.set(key, call.value);
          if (call.kind === "remove") records.delete(key);
          if (call.kind === "list") return JSON.stringify([...records].filter(([k]) => k.startsWith(`${call.collection}/`)).map(([k, value]) => ({ key: k.slice(String(call.collection).length + 1), value })));
          return "null";
        },
        "ext.chat": JSON.stringify("Gary"),
        "ext.linked": (data: unknown) => (linked.push(JSON.parse(String(data))), "null"),
        "ext.tick": () => (ticks.push(1), "null"),
        "ext.done": "null",
        "ext.open": "null",
      },
    },
  };
}

/** Google's sign-in and YouTube's API, with the playlist's videos as `held`, and the videos added kept in `added`. */
function google(held: string[], added: string[] = []) {
  return {
    "POST https://oauth2.googleapis.com/device/code": () => ({ status: 200, body: { device_code: "dev-1", user_code: "BXKD-QTRM", verification_url: "https://www.google.com/device", expires_in: 1800, interval: 1 } }),
    "POST https://oauth2.googleapis.com/token": (request: { body?: unknown }) =>
      String(request.body).includes("refresh_token=")
        ? { status: 200, body: { access_token: "at-2", expires_in: 3599 } }
        : { status: 200, body: { access_token: "at-1", refresh_token: "rt-1", expires_in: 3599 } },
    // `videoId` asks whether the playlist holds that one video.
    "GET https://www.googleapis.com/youtube/v3/playlistItems*": (request: { url?: string }) => {
      const one = new URL(String(request.url)).searchParams.get("videoId");
      const items = [...held, ...added].filter((id) => !one || id === one);
      return { status: 200, body: { items: items.map((id) => ({ snippet: { title: `Video ${id}`, publishedAt: "2026-12-19T11:00:00Z", resourceId: { videoId: id } } })) } };
    },
    "POST https://www.googleapis.com/youtube/v3/playlistItems*": (request: { body?: unknown }) => {
      added.push((JSON.parse(String(request.body)) as { snippet: { resourceId: { videoId: string } } }).snippet.resourceId.videoId);
      return { status: 200, body: { id: "item" } };
    },
    "GET https://www.googleapis.com/youtube/v3/playlists*": () => ({ status: 200, body: { items: [{ id: PLAYLIST.id, snippet: { title: PLAYLIST.title }, contentDetails: { itemCount: held.length } }] } }),
  };
}

test("a_videos_address_names_it", () => {
  expect(videoOf("https://www.youtube.com/watch?v=9bZkp7q19f0")).toBe("9bZkp7q19f0");
  expect(videoOf("https://youtube.com/watch?t=42&v=9bZkp7q19f0")).toBe("9bZkp7q19f0");
  expect(videoOf("https://youtu.be/9bZkp7q19f0")).toBe("9bZkp7q19f0");
  expect(videoOf("https://www.youtube.com/feed")).toBe(undefined);
});

test("the_sign_in_shows_googles_code_and_keeps_the_sign_in_sealed", async () => {
  const h = host();
  const app = await open("./main.tsx", { width: 400, height: 800, host: h.host, network: google([]) });
  await app.waitFor("text:Sign in to YouTube");
  await app.press("label:Sign in to YouTube");
  await app.waitFor("text:BXKD-QTRM");
  expect(app.shows("text:Enter this code at google.com/device, on any device:")).toBe(true);
  // Google says that the code was entered: the sign-in is kept as the extension's sealed secret, and the pane goes on.
  await app.waitUntil(() => h.secrets.get("google") === "rt-1", { timeout: 5000 });
  await app.waitFor("text:Add Gary's videos to a playlist");
});

test("a_link_of_a_ticked_chat_adds_its_video_once", async () => {
  const added: string[] = [];
  const run = (held: string[]) =>
    host({ secrets: { google: "rt-1", "client-id": "id", "client-secret": "shh" }, records: { "playlists/Gary": PLAYLIST }, link: { url: "https://youtu.be/9bZkp7q19f0", act: true, chat: "Gary", from: "Gary", at: 1, mine: false } });
  const first = run([]);
  // A hidden run of the extension's `onLinks`: it draws nothing, and says that it handled the link.
  const app = await open("./main.tsx", { width: 400, height: 800, host: first.host, network: google([], added) });
  await app.waitUntil(() => first.linked.length === 1);
  expect([first.linked[0], app.texts()]).toEqual([{ url: "https://youtu.be/9bZkp7q19f0", done: true }, []]);
  expect(added).toEqual(["9bZkp7q19f0"]);
  // A second device, or a second run, finds it in the playlist: it adds nothing.
  const second = run(["9bZkp7q19f0"]);
  await open("./main.tsx", { width: 400, height: 800, host: second.host, network: google(["9bZkp7q19f0"], added) });
  await new Promise((done) => setTimeout(done, 500));
  expect(second.linked.at(-1)?.done).toBe(true);
  expect(added).toEqual(["9bZkp7q19f0"]);
});

test("a_link_that_the_person_sent_adds_nothing", async () => {
  const added: string[] = [];
  const mine = host({ secrets: { google: "rt-1", "client-id": "id", "client-secret": "shh" }, records: { "playlists/Gary": PLAYLIST }, link: { url: "https://youtu.be/abcdefg", act: true, chat: "Gary", from: "You", at: 1, mine: true } });
  await open("./main.tsx", { width: 400, height: 800, host: mine.host, network: google([], added) });
  await new Promise((done) => setTimeout(done, 300));
  expect([mine.linked.at(-1)?.done, added]).toEqual([true, []]);
});

test("a_link_of_a_chat_with_no_playlist_yet_waits_for_the_playlist_picked", async () => {
  const added: string[] = [];
  const link = host({ secrets: { google: "rt-1", "client-id": "id", "client-secret": "shh" }, link: { url: "https://youtu.be/abcdefg", act: true, chat: "Gary", from: "Gary", at: 1, mine: false } });
  await open("./main.tsx", { width: 400, height: 800, host: link.host, network: google([], added) });
  await new Promise((done) => setTimeout(done, 300));
  // Handled, so that no device runs it again: the video waits in the extension's own records.
  expect([link.linked.at(-1)?.done, added, link.records.get("waiting/abcdefg")]).toEqual([true, [], { chats: ["Gary"], why: "playlist" }]);
  // The pane: the person picks a playlist, and the video goes to it.
  const pane = host({ secrets: { google: "rt-1", "client-id": "id", "client-secret": "shh" }, records: Object.fromEntries(link.records), ticked: ["Gary"] });
  const app = await open("./main.tsx", { width: 400, height: 800, host: pane.host, network: google([], added) });
  await app.waitFor("text:Pick a playlist");
  await app.press("text:Pick a playlist");
  await app.waitFor("text:From Gary");
  await app.press("text:0 videos");
  await app.waitUntil(() => added.length === 1 && !pane.records.has("waiting/abcdefg"));
  expect(added).toEqual(["abcdefg"]);
});

test("signed_out_the_link_waits_and_is_added_after_the_sign_in", async () => {
  const added: string[] = [];
  const out = { ...google([], added), "POST https://oauth2.googleapis.com/token": () => ({ status: 400, body: { error: "invalid_grant" } }) };
  const run = host({ secrets: { google: "rt-old", "client-id": "id", "client-secret": "shh" }, records: { "playlists/Gary": PLAYLIST }, link: { url: "https://youtu.be/abcdefg", act: true, chat: "Gary", from: "Gary", at: 1, mine: false } });
  await open("./main.tsx", { width: 400, height: 800, host: run.host, network: out });
  await new Promise((done) => setTimeout(done, 300));
  expect([run.linked.at(-1)?.done, run.records.get("waiting/abcdefg")]).toEqual([true, { chats: ["Gary"], why: "signIn" }]);
  // The pane: "Sign in again to add 1 video". Once Google signed the person in, the video goes to the playlist.
  const pane = host({ secrets: { google: "rt-old", "client-id": "id", "client-secret": "shh" }, records: Object.fromEntries(run.records), ticked: ["Gary"] });
  // Google refuses the old sign-in alone: a new one, made with the code, works.
  const fine = google([], added);
  const back = { ...fine, "POST https://oauth2.googleapis.com/token": (request: { body?: unknown }) => (String(request.body).includes("refresh_token=rt-old") ? { status: 400, body: { error: "invalid_grant" } } : fine["POST https://oauth2.googleapis.com/token"](request)) };
  const app = await open("./main.tsx", { width: 400, height: 800, host: pane.host, network: back });
  await app.waitFor("text:Sign in again to add 1 video.");
  await app.press("label:Sign in to YouTube");
  await app.waitUntil(() => added.length === 1 && !pane.records.has("waiting/abcdefg"), { timeout: 5000 });
  expect(added).toEqual(["abcdefg"]);
  await app.waitFor("text:Add Gary's videos to a playlist");
});

test("the_pane_of_a_ticked_chat_lists_its_playlist", async () => {
  const h = host({ secrets: { google: "rt-1", "client-id": "id", "client-secret": "shh" }, records: { "playlists/Gary": PLAYLIST }, ticked: ["Gary"] });
  const app = await open("./main.tsx", { width: 400, height: 800, host: h.host, network: google(["v1", "v2"]) });
  await app.waitFor("text:From Gary");
  await app.waitFor("text:Video v1");
  expect(app.shows("text:Video v2")).toBe(true);
  expect(app.shows("text:Each YouTube link sent in this chat")).toBe(true);
});

test("a_video_that_youtube_refuses_is_dropped_and_the_others_still_go", async () => {
  const added: string[] = [];
  const net = google([], added);
  // YouTube refuses the video `gone0000` (deleted): the next one goes, to each chat's playlist that sent it.
  const network = {
    ...net,
    "GET https://www.googleapis.com/youtube/v3/playlistItems*": () => ({ status: 200, body: { items: [] } }),
    "POST https://www.googleapis.com/youtube/v3/playlistItems*": (request: { body?: unknown }) => {
      const { playlistId, resourceId } = (JSON.parse(String(request.body)) as { snippet: { playlistId: string; resourceId: { videoId: string } } }).snippet;
      if (resourceId.videoId === "gone0000") return { status: 404, body: {} };
      added.push(`${playlistId} ${resourceId.videoId}`);
      return { status: 200, body: { id: "item" } };
    },
  };
  const pane = host({
    secrets: { google: "rt-1", "client-id": "id", "client-secret": "shh" },
    records: { "playlists/Gary": PLAYLIST, "playlists/Family": { id: "PLfamily", title: "From Family" }, "waiting/gone0000": { chats: ["Gary"], why: "playlist" }, "waiting/kept0000": { chats: ["Gary", "Family"], why: "playlist" } },
    ticked: ["Gary"],
  });
  await open("./main.tsx", { width: 400, height: 800, host: pane.host, network });
  await new Promise((done) => setTimeout(done, 500));
  expect([pane.records.has("waiting/gone0000"), pane.records.has("waiting/kept0000"), added]).toEqual([false, false, ["PLgary kept0000", "PLfamily kept0000"]]);
});

const SIGNED_IN = { google: "rt-1", "client-id": "id", "client-secret": "shh" };
/** YouTube's answer for a playlist that it cannot see (yet). */
const NOT_FOUND = { status: 404, body: { error: { errors: [{ reason: "playlistNotFound" }] } } };

test("a_new_playlist_is_first_in_the_picker_and_a_just_made_one_is_not_a_refusal", async () => {
  // YouTube cannot see a playlist for a second or two after it made it: the list of its videos answers "not found" twice.
  const lists: string[] = [];
  const net = {
    ...google([]),
    "GET https://www.googleapis.com/youtube/v3/playlists*": () => ({ status: 200, body: { items: [{ id: "PLold", snippet: { title: "Old favourites" }, contentDetails: { itemCount: 3 } }] } }),
    "POST https://www.googleapis.com/youtube/v3/playlists*": () => ({ status: 200, body: { id: "PLnew", snippet: { title: "From Gary" } } }),
    "GET https://www.googleapis.com/youtube/v3/playlistItems*": (request: { url?: string }) => {
      lists.push(String(request.url));
      return lists.length <= 2 ? NOT_FOUND : { status: 200, body: { items: [{ snippet: { title: "Video v1", resourceId: { videoId: "v1" } } }] } };
    },
  };
  const h = host({ secrets: SIGNED_IN, ticked: ["Gary"] });
  const app = await open("./main.tsx", { width: 400, height: 900, host: h.host, network: net });
  await app.waitFor("text:Pick a playlist");
  await app.press("text:Pick a playlist");
  await app.waitFor("text:Old favourites");
  // "New playlist" comes before the person's own playlists.
  const texts = app.texts();
  expect(texts.indexOf("New playlist")).toBeGreaterThan(-1);
  expect(texts.indexOf("New playlist")).toBeLessThan(texts.indexOf("Old favourites"));
  await app.press("text:New playlist");
  await app.waitFor("text:Video v1", { timeout: 8000 });
  expect([app.shows("text:YouTube refused."), app.shows("text:From Gary"), h.records.get("playlists/Gary")]).toEqual([false, true, { id: "PLnew", title: "From Gary" }]);
});

test("a_video_waits_while_youtube_cannot_see_its_playlist_yet", async () => {
  const added: string[] = [];
  let lists = 0;
  const net = {
    ...google([], added),
    "GET https://www.googleapis.com/youtube/v3/playlistItems*": () => (lists++, NOT_FOUND),
  };
  const pane = host({ secrets: SIGNED_IN, records: { "playlists/Gary": PLAYLIST, "waiting/abcdefg": { chats: ["Gary"], why: "playlist" } }, ticked: ["Gary"] });
  const app = await open("./main.tsx", { width: 400, height: 900, host: pane.host, network: net });
  // The first try and four more, a second apart, for the video; the sixth call is the pane listing the playlist, after that.
  // The video stays where it waits, for the next run.
  await app.waitUntil(() => lists >= 6, { timeout: 8000 });
  expect([lists >= 6, pane.records.get("waiting/abcdefg"), added]).toEqual([true, { chats: ["Gary"], why: "playlist" }, []]);
});

test("the_switch_follows_the_persons_answer_to_moyos_question_when_they_come_back", async () => {
  // `askChat` opens Moyo's own page and returns at once: the person answers there, later, and the pane must show the answer.
  const ask = { secrets: SIGNED_IN, ticked: [] as string[] };
  const h = host(ask);
  const app = await open("./main.tsx", { width: 400, height: 900, host: h.host, network: google([]) });
  await app.waitFor("text:Needs your OK to see this chat's YouTube links");
  await app.press("text:Add Gary's videos to a playlist");
  await app.waitFor("text:Waiting for your OK in Moyo's settings");
  expect(h.ticks.length).toBe(1);
  // The person ticks the chat in Moyo's page and goes back to the pane.
  ask.ticked.push("Gary");
  await app.waitFor("text:Each YouTube link sent in this chat", { timeout: 5000 });
  expect(app.shows("text:Pick a playlist")).toBe(true);
});
