// GitHub on a stand-in host (`ext.call` keeps its records and gives its secret) and a stand-in GitHub: without a token it
// says so, and the repositories added on two devices (two records that the account synced) list on both. Run in this folder
// after `just extension-kit extensions/github`: `nsh test main.test.tsx`.
import { expect, open, test } from "nsh/test";

/** A host that keeps records and holds the secret `token` when given one, as Moyo's core does for an extension. */
function host(token: string | null, repos: string[]) {
  const records = new Map<string, unknown>(repos.map((name) => [`repos/${name}`, { name, added: 1 }]));
  return {
    handlers: {
      "ext.call": (data: unknown) => {
        const call = JSON.parse(String(data)) as { kind: string; collection?: string; key?: string; value?: unknown; name?: string };
        if (call.kind === "secret") return JSON.stringify(call.name === "token" ? token : null);
        const key = `${call.collection}/${call.key}`;
        if (call.kind === "get") return JSON.stringify(records.get(key) ?? null);
        if (call.kind === "put") records.set(key, call.value);
        if (call.kind === "remove") records.delete(key);
        if (call.kind === "list") return JSON.stringify([...records].filter(([k]) => k.startsWith(`${call.collection}/`)).map(([k, value]) => ({ key: k.slice(String(call.collection).length + 1), value })));
        return "null";
      },
      "ext.chat": "null",
      "ext.done": "null",
    },
  };
}

const github = {
  "GET https://api.github.com/*": (request: { url: string; headers: Record<string, string> }) => {
    if (request.headers.authorization !== "Bearer tok") return { status: 401, body: { message: "Bad credentials" } };
    if (request.url.includes("/pulls")) return { status: 200, body: [{ number: 7, title: "Fix the build", html_url: "https://github.com/x/pull/7", user: { login: "lolly" } }] };
    return { status: 200, body: [{ commit: { message: "Release 1.2", author: { name: "Ana", date: "2026-12-11T00:00:00Z" } } }] };
  },
};

test("without_a_token_it_says_github_needs_a_token", async () => {
  const app = await open("./main.tsx", { width: 400, height: 900, host: host(null, ["mrtolkien/moyo"]), network: {} });
  await app.waitFor("text:GitHub needs a token");
});

test("two_repositories_added_on_two_devices_list_on_both", async () => {
  // Each device added one: the account's sync gives both records to each.
  for (const device of ["laptop", "phone"]) {
    const app = await open("./main.tsx", { width: 400, height: 900, host: host("tok", ["mrtolkien/moyo", "mrtolkien/tolkhome"]), network: github });
    await app.waitFor("text:mrtolkien/moyo");
    expect({ device, both: app.shows("text:mrtolkien/tolkhome") }).toEqual({ device, both: true });
    await app.waitFor("text:Fix the build");
  }
});
