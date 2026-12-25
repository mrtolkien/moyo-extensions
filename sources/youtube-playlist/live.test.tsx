// On Google's real sign-in, with no saved answer: it fails when Google changes it, or refuses this extension's keys. Adding a
// video needs a person's sign-in, so no test does it on the real YouTube. `nsh test live.test.tsx`.
import { expect, open, test } from "nsh/test";

/** A host that keeps records and secrets, and gives the hidden run its link. */
function host(o: { link?: object; secrets?: Record<string, string>; records?: Record<string, unknown> } = {}) {
  const records = new Map(Object.entries(o.records ?? {}));
  const linked: { done?: boolean }[] = [];
  const call = (data: unknown) => {
    const c = JSON.parse(String(data)) as { kind: string; collection?: string; key?: string; value?: unknown; name?: string };
    if (c.kind === "secret") return JSON.stringify(o.secrets?.[c.name!] ?? null);
    if (c.kind === "linkChats" || c.kind === "list") return "[]";
    if (c.kind === "get") return JSON.stringify(records.get(`${c.collection}/${c.key}`) ?? null);
    if (c.kind === "put") records.set(`${c.collection}/${c.key}`, c.value);
    return "null";
  };
  const handlers = { "ext.call": call, "ext.chat": JSON.stringify("Gary"), "ext.linked": (data: unknown) => (linked.push(JSON.parse(String(data))), "null"), "ext.tick": "null", "ext.done": "null", "ext.open": "null" };
  return { records, linked, host: { params: o.link ? { view: "@link", link: o.link } : {}, handlers } };
}

test("google_gives_a_code_to_sign_in_with", async () => {
  const app = await open("./main.tsx", { width: 400, height: 800, host: host().host, network: "live" });
  await app.waitFor("text:Sign in to YouTube");
  await app.press("label:Sign in to YouTube");
  await app.waitUntil(() => app.texts().some((t) => /^[A-Z]{3,4}-[A-Z]{3,4}(-[A-Z]{3,4})?$/.test(t)), { timeout: 10_000 });
  expect(app.shows("text:Enter this code at google.com/device, on any device:")).toBe(true);
});

test("google_refuses_a_sign_in_that_is_gone_in_the_words_that_the_extension_reads", async () => {
  const link = { url: "https://youtu.be/9bZkp7q19f0", act: true, chat: "Gary", from: "Gary", at: 1, mine: false };
  const h = host({ link, secrets: { google: "not-a-sign-in" }, records: { "playlists/Gary": { id: "PL0", title: "From Gary" } } });
  const app = await open("./main.tsx", { width: 400, height: 800, host: h.host, network: "live" });
  await app.waitUntil(() => h.linked.length > 0, { timeout: 10_000 });
  expect([h.linked[0]!.done, h.records.get("waiting/9bZkp7q19f0")]).toEqual([true, { chats: ["Gary"], why: "signIn" }]);
});
