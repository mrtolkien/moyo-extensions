// Lolalytics' tier list: the ten champions at its top for a role, a rank and a patch. The page carries its numbers as the JSON of
// its framework (Qwik): one list of values, `objs`, in which a value names another by its place in the list, in base 36.
import type { Tier } from "./facts";
import { text } from "./net";

/** The champions that a card shows. */
export const TOP = 10;

/** What a tier list is asked for: the words of Lolalytics' own address, "" for what it chooses by itself. */
export type Ask = { lane: string; tier: string; patch: string; region: string };

/** A choice's word in the address, and the word that a reader sees. */
type Choice = readonly [value: string, name: string];
export const LANES: readonly Choice[] = [["", "All roles"], ["top", "Top"], ["jungle", "Jungle"], ["middle", "Mid"], ["bottom", "Bot"], ["support", "Support"]];
export const RANKS: readonly Choice[] = [
  ["all", "All ranks"],
  ["iron", "Iron"],
  ["bronze", "Bronze"],
  ["silver", "Silver"],
  ["gold", "Gold"],
  ["gold_plus", "Gold+"],
  ["platinum", "Platinum"],
  ["platinum_plus", "Platinum+"],
  ["emerald", "Emerald"],
  ["", "Emerald+"],
  ["diamond", "Diamond"],
  ["diamond_plus", "Diamond+"],
  ["d2_plus", "Diamond 2+"],
  ["master", "Master"],
  ["master_plus", "Master+"],
  ["grandmaster", "Grandmaster"],
  ["grandmaster_plus", "Grandmaster+"],
  ["challenger", "Challenger"],
  ["1trick", "One-tricks"],
];
export const PATCHES: readonly Choice[] = [["", "This patch"], ["7", "Last 7 days"], ["14", "Last 14 days"], ["30", "Last 30 days"]];

const nameIn = (choices: readonly Choice[], value: string): string => choices.find(([v]) => v === value)?.[1] ?? value;

/** The page of a tier list. */
export function tierPage(ask: Ask): string {
  const query = (["lane", "tier", "patch", "region"] as const).filter((k) => ask[k] !== "").map((k) => `${k}=${encodeURIComponent(ask[k])}`);
  return `https://lolalytics.com/lol/tierlist/${query.length > 0 ? `?${query.join("&")}` : ""}`;
}

/** What an address of Lolalytics' tier list asks for: none for another page, or for a mode other than ranked. */
export function askOfAddress(url: string): Ask | undefined {
  const m = /^https:\/\/lolalytics\.com\/lol\/tierlist\/?(?:\?([^#]*))?(?:#|$)/.exec(url);
  if (!m) return undefined;
  const query = new URLSearchParams(m[1] ?? "");
  const word = (key: string) => (/^[a-z0-9_.]{1,20}$/.test(query.get(key) ?? "") ? query.get(key)! : "");
  return { lane: word("lane"), tier: word("tier"), patch: word("patch"), region: word("region") };
}

/** The champion that an address of a build names, by its short name: "ahri" of `/lol/ahri/build/`. */
export const buildOfAddress = (url: string): string | undefined => /^https:\/\/lolalytics\.com\/lol\/([a-z]+)\/build(?:[/?#]|$)/.exec(url)?.[1];

type Row = { rank: number; tier: number; wr: number; avgWrDelta: number; pr: number; br: number; games: number };

/** A row of the list: the champion's number at Riot, and its values. */
export type Listed = Omit<Tier, "champion"> & { id: number };

/** The first champions of a page of Lolalytics', in its own order, with the patch that it shows and its rank's average. */
export function tiersOfPage(html: string): { rows: Listed[]; patch: string; average?: number } {
  const said = /<script type="qwik\/json">([\s\S]*?)<\/script>/.exec(html)?.[1];
  if (!said) throw new Error("Lolalytics' page has no data");
  const objs = (JSON.parse(said) as { objs: unknown[] }).objs;
  const at = (ref: unknown): unknown => (typeof ref === "string" && /^[0-9a-z]+!?$/.test(ref) ? objs[parseInt(ref, 36)] : ref);
  const shaped = (key: string) => objs.filter((o): o is Record<string, unknown> => typeof o === "object" && o !== null && !Array.isArray(o) && key in o);
  // The page's rows in its order: each names a champion and its values. The first twenty are drawn, the rest wait for a scroll.
  const rows = shaped("cid").flatMap((o): Listed[] => {
    const id = at(o.cid);
    const row = at(o.row);
    if (typeof id !== "number" || typeof row !== "object" || row === null || !("topElo" in row)) return [];
    const r = Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(at(v))])) as unknown as Row;
    const lane = LANES.find(([value]) => value === at((row as { lane?: unknown }).lane))?.[1];
    return [{ id, ...(lane ? { lane } : {}), tier: TIERS[r.tier] ?? "", win: r.wr, delta: r.avgWrDelta, pick: r.pr, ban: r.br, games: r.games }];
  });
  const average = shaped("avgWr").map((o) => at(o.avgWr)).find((v): v is number => typeof v === "number");
  const patch = shaped("currentPatch").map((o) => at(o.currentPatch)).find((v): v is string => typeof v === "string");
  return { rows: rows.slice(0, TOP), patch: patch ?? "", ...(average === undefined ? {} : { average }) };
}

/** Lolalytics' tiers by their number. */
const TIERS = ["", "S+", "S", "S-", "A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-"];

/** The list that `ask` names, with the words over it. */
export async function fetchTiers(ask: Ask): Promise<{ lane: string; rank: string; patch: string; region?: string; average?: number; rows: Listed[] }> {
  const { rows, patch, average } = tiersOfPage(await text(tierPage(ask)));
  const days = PATCHES.find(([v]) => v !== "" && v === ask.patch)?.[1];
  return {
    lane: nameIn(LANES, ask.lane),
    rank: nameIn(RANKS, ask.tier === "emerald_plus" ? "" : ask.tier),
    patch: days ?? `Patch ${ask.patch || patch}`,
    ...(ask.region && ask.region !== "all" ? { region: ask.region.toUpperCase() } : {}),
    ...(average === undefined ? {} : { average }),
    // A list of one role names it over its rows; a list of all of them names it in each.
    rows: ask.lane === "" ? rows : rows.map(({ lane: _, ...row }) => row),
  };
}
