// Tolkhome on a stand-in host (`ext.call` keeps its records) and a stand-in network: what it stored shows at once, the home site
// out of reach is said and changes nothing, a search the stored picks do not answer asks the site, and with nothing stored and
// no reach it says how picks come. Run in this folder after `just extension-kit extensions/tolkhome`: `nsh test main.test.tsx`.
import { expect, open, test } from "nsh/test";

const HOUR = 3_600_000;
/** A row's name keeps its words together: its spaces are no-break spaces. */
const name = (text: string) => `text:${text.replaceAll(" ", "\u00a0")}`;
const pick = (i: number) => ({ name: `Pick ${i}`, cuisine: "Soba", rating: (3.8 - i / 100).toFixed(2), open: true });
const STORED = { updated: Date.now() - 2 * HOUR, picks: Array.from({ length: 16 }, (_, i) => pick(i)), week: [{ day: "Fri 11", lunch: "", dinner: "Salmon with miso", today: true }] };

/** A host that keeps records, as Moyo's core does for an extension. */
function host(kept?: unknown) {
  const records = new Map<string, unknown>(kept ? [["state/latest", kept]] : []);
  return {
    handlers: {
      "ext.call": (data: unknown) => {
        const call = JSON.parse(String(data)) as { kind: string; collection: string; key: string; value?: unknown };
        const key = `${call.collection}/${call.key}`;
        if (call.kind === "get") return JSON.stringify(records.get(key) ?? null);
        if (call.kind === "put") records.set(key, call.value);
        return "null";
      },
      "ext.chat": "null",
      "ext.done": "null",
    },
  };
}

test("16_stored_picks_show_in_the_first_frame_under_updated_2_hours_ago_with_no_network", async () => {
  const app = await open("./main.tsx", { width: 400, height: 900, host: host(STORED), network: {} });
  await app.waitFor("text:Lunch picks · 16");
  expect(app.shows(name("Pick 0"))).toBe(true);
  expect(app.texts().some((t) => t.startsWith("Updated 2 hours ago"))).toBe(true);
});

test("out_of_reach_keeps_the_stored_picks_and_says_docker_3001_is_out_of_reach_from_here", async () => {
  const app = await open("./main.tsx", { width: 400, height: 900, host: host(STORED), network: {} });
  await app.waitFor("text:Updated 2 hours ago · docker:3001 is out of reach from here");
  expect(app.shows("text:Lunch picks · 16")).toBe(true);
});

test("soba_asks_the_site", async () => {
  // The site answers its search, and is out of reach for anything else.
  const found = { updated: Date.now(), found: [{ name: "Soba Kamiya", cuisine: "Soba", rating: "3.75", open: true }] };
  const network = {
    "GET http://docker:3001/*": (request: { url: string }) => (request.url.includes("q=soba") ? { status: 200, body: found } : { error: "unreachable" }),
  };
  const app = await open("./main.tsx", { width: 400, height: 900, host: host({ ...STORED, picks: [{ ...pick(1), name: "Sushi Tatsu", cuisine: "Sushi" }] }), network });
  await app.waitFor(name("Sushi Tatsu"));
  await app.type("label:Find a restaurant", "soba");
  await app.waitFor(name("Soba Kamiya"));
});

test("nothing_stored_and_no_reach_says_no_picks_yet", async () => {
  const app = await open("./main.tsx", { width: 400, height: 900, host: host(), network: {} });
  await app.waitFor("text:No picks yet");
});

test("a_pick_opened_once_a_chat_is_in_use_offers_to_share_with_it", async () => {
  // The view starts before any chat is open: the chat is asked when the pick opens.
  let inUse: string | null = null;
  const shown = host(STORED);
  const app = await open("./main.tsx", { width: 400, height: 900, host: { handlers: { ...shown.handlers, "ext.chat": () => JSON.stringify(inUse) } }, network: {} });
  await app.waitFor(name("Pick 0"));
  inUse = "Notes";
  await app.press(name("Pick 0"));
  await app.waitFor("text:Share with Notes");
});
