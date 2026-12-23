// A host for OGS's tests: it keeps records and gives settings as Moyo's core does, names the chat in use, and hears cards.
export const HOUR = 3_600_000;

/** A game as OGS keeps it. */
export const game = (i: number, moves?: string) => ({
  id: 93251400 - i,
  opponent: i === 0 ? "Leetcat" : `Player ${i}`,
  rank: "12k",
  colour: "b",
  size: 9,
  result: "Won by 36.5 points",
  won: true,
  ended: Date.now() - (i + 1) * HOUR,
  ...(moves ? { moves } : {}),
});

/** The keys that a view named last, each with its word: what Moyo's status bar shows. */
export const keysOf = (calls: { name: string; data: unknown }[]): Record<string, string> => {
  const lists = calls.filter((c) => c.name === "ext.keys").map((c) => (JSON.parse(String(c.data)) as { keys?: { key: string; word: string }[] }).keys);
  return Object.fromEntries((lists.filter((l) => l !== undefined).at(-1) ?? []).map((k) => [k.key, k.word]));
};

/** A host that keeps `records` (`collection/key` to value), gives the setting `player`, and names `chat` as in use. */
export function host(o: { records?: Record<string, unknown>; player?: string; chat?: string } = {}) {
  const records = new Map<string, unknown>(Object.entries(o.records ?? {}));
  return {
    records,
    handlers: {
      "ext.call": (data: unknown) => {
        const call = JSON.parse(String(data)) as { kind: string; collection?: string; key?: string; value?: unknown; id?: string; from?: string; to?: string; limit?: number };
        if (call.kind === "setting") return JSON.stringify(call.id === "player" ? (o.player ?? "1469840") : null);
        const key = `${call.collection}/${call.key}`;
        if (call.kind === "get") return JSON.stringify(records.get(key) ?? null);
        if (call.kind === "put") records.set(key, call.value);
        if (call.kind === "remove") records.delete(key);
        if (call.kind === "list") {
          const prefix = `${call.collection}/`;
          const found = [...records]
            .filter(([k]) => k.startsWith(prefix))
            .map(([k, value]) => ({ key: k.slice(prefix.length), value }))
            .filter((r) => (call.from === undefined || r.key >= call.from) && (call.to === undefined || r.key < call.to))
            .sort((a, b) => (a.key < b.key ? -1 : 1))
            .slice(0, call.limit ?? 1000);
          return JSON.stringify(found);
        }
        return "null";
      },
      "ext.chat": JSON.stringify(o.chat ?? null),
      "ext.card": "null",
      "ext.pane": "null",
      "ext.keys": "null",
      "ext.beat": null,
      "ext.ready": null,
    },
  };
}
