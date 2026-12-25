// A host for the tests: it keeps records as Moyo's core does, names the chat in use, and hears cards and panes.
import type { Kept } from "./kept";
import type { Game } from "./opgg";

export const HOUR = 3_600_000;

/** A match of the list: the newest one is won with Ahri, the ones before lost. */
export const game = (i = 0, more: Partial<Game> = {}): Game => ({
  id: `game${i}=`,
  created: new Date(Date.now() - (i + 1) * HOUR).toISOString(),
  at: Date.now() - (i + 1) * HOUR,
  queue: "Ranked Solo",
  seconds: 1800,
  won: i === 0,
  champion: "Ahri",
  championId: 103,
  kills: 7,
  deaths: i,
  assists: 3,
  cs: 200,
  items: [3078],
  ...more,
});

export const ME = { name: "Tester", tag: "EUW", region: "EUW" };
/** The records of a player with these matches. */
export const kept = (...games: Game[]): Record<string, unknown> => ({
  "state/me": ME,
  "state/latest": { profile: { ...ME, level: 100, rank: "Gold 2 · 40 LP" }, games, fetched: Date.now() - 2 * HOUR } satisfies Kept,
});

type Call = { name: string; data: unknown };
/** What a view asked Moyo for last under `name`, such as the card that it shared. */
export const last = (calls: Call[], name: string) => {
  const found = calls.filter((c) => c.name === name).at(-1);
  return found && JSON.parse(String(found.data));
};

/** A host that keeps `records` (`collection/key` to value), and names `chat` as in use. */
export function host(o: { records?: Record<string, unknown>; chat?: string } = {}) {
  const records = new Map<string, unknown>(Object.entries(o.records ?? {}));
  return {
    records,
    handlers: {
      "ext.call": (data: unknown) => {
        const call = JSON.parse(String(data)) as { kind: string; collection?: string; key?: string; value?: unknown };
        const key = `${call.collection}/${call.key}`;
        if (call.kind === "get") return JSON.stringify(records.get(key) ?? null);
        if (call.kind === "put") records.set(key, call.value);
        if (call.kind === "remove") records.delete(key);
        if (call.kind === "list") {
          const prefix = `${call.collection}/`;
          return JSON.stringify([...records].filter(([k]) => k.startsWith(prefix)).map(([k, value]) => ({ key: k.slice(prefix.length), value })));
        }
        return "null";
      },
      "ext.chat": JSON.stringify(o.chat ?? null),
      "ext.card": "null",
      "ext.pane": "null",
      "ext.open": "null",
      "ext.keys": "null",
      "ext.size": "null",
      "ext.beat": null,
      "ext.ready": null,
    },
  };
}
