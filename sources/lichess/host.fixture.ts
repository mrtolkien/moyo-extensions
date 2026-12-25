// A host for the tests: it keeps records as Moyo's core does, names the chat in use, and hears cards; and a famous game to
// show, as the site's reader keeps it.
import { gameOf, readSan, rowsOf, START } from "./chess";
import type { Game } from "./kept";

export const HOUR = 3_600_000;

/** Morphy's game at the Opera of Paris, 1858: a castle, two sacrifices, and a mate at White's 17th move. */
export const OPERA = "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#".split(" ");
const opera = gameOf(START, OPERA, readSan);
/** Its moves as letters. */
export const LETTERS = opera.letters;

/** A game as the extension keeps it: the player `morphy`, White, against `Duke` or another. */
export const game = (i = 0, more: Partial<Game> = {}): Game => ({
  id: `game${String(i).padStart(4, "0")}`,
  opponent: i === 0 ? "Duke" : `Player ${i}`,
  rating: 1500 + i,
  side: "w",
  outcome: "won",
  result: "Won by checkmate",
  clock: "10+0 rapid",
  opening: "Philidor Defense",
  ended: Date.now() - (i + 1) * HOUR,
  moves: LETTERS,
  final: rowsOf(opera.end),
  last: opera.end.last!,
  player: "morphy",
  ...more,
});

export const ME = { "me/player": { id: "morphy", name: "Morphy" } };
export const kept = (...games: Game[]): Record<string, unknown> => ({ ...ME, ...Object.fromEntries(games.map((g) => [`games/${g.id}`, g])) });

/** The keys that a view named last, each with its word: what Moyo's status bar shows. */
export const keysOf = (calls: { name: string; data: unknown }[]): Record<string, string> => {
  const lists = calls.filter((c) => c.name === "ext.keys").map((c) => (JSON.parse(String(c.data)) as { keys?: { key: string; word: string }[] }).keys);
  return Object.fromEntries((lists.filter((l) => l !== undefined).at(-1) ?? []).map((k) => [k.key, k.word]));
};

/** The card that a view shared last. */
export const cardOf = (calls: { name: string; data: unknown }[]) => JSON.parse(String(calls.filter((c) => c.name === "ext.card").at(-1)!.data));

/** A host that keeps `records` (`collection/key` to value), and names `chat` as in use. */
export function host(o: { records?: Record<string, unknown>; chat?: string } = {}) {
  const records = new Map<string, unknown>(Object.entries(o.records ?? {}));
  return {
    records,
    handlers: {
      "ext.call": (data: unknown) => {
        const call = JSON.parse(String(data)) as { kind: string; collection?: string; key?: string; value?: unknown; from?: string; to?: string; limit?: number };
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
