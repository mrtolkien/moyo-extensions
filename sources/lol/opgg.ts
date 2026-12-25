// OP.GG's public server for assistants (https://mcp-api.op.gg/mcp): a player's profile and matches, a match with its ten
// players, and how a champion does. It asks for no key. Riot's own API does, and its rules forbid a key inside an app that
// is handed out, so this extension does not use it.
//
// It answers a text of its own: lines that name the fields of each shape, `class Team: key,participants`, then one value
// written as calls, `Team("BLUE",[…])`. `read` turns that text into objects.
import { type Build, type Match, type Player, type Team } from "./facts";
import { get } from "./net";

const SERVER = "https://mcp-api.op.gg/mcp";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** The value that an answer of OP.GG writes. */
export function read(answer: string): Json {
  const fields = new Map<string, string[]>();
  let from = 0;
  for (;;) {
    const line = /^class (\w+): ?([^\n]*)\n/.exec(answer.slice(from, from + 4000));
    if (!line) break;
    fields.set(line[1]!, line[2]!.split(",").map((name) => name.trim()));
    from += line[0].length;
  }
  let at = from;
  const blank = () => {
    while (at < answer.length && " \n\r\t".includes(answer[at]!)) at++;
  };
  const fail = (): never => {
    throw new Error(`OP.GG's answer has something unknown at letter ${at}`);
  };
  const list = (end: string): Json[] => {
    const all: Json[] = [];
    at++;
    for (blank(); answer[at] !== end; blank()) {
      if (at >= answer.length) fail();
      all.push(value());
      blank();
      if (answer[at] === ",") at++;
      else if (answer[at] !== end) fail();
    }
    at++;
    return all;
  };
  const value = (): Json => {
    blank();
    const c = answer[at]!;
    if (c === '"') {
      const start = at++;
      while (answer[at] !== '"') {
        if (at >= answer.length) fail();
        at += answer[at] === "\\" ? 2 : 1;
      }
      return JSON.parse(answer.slice(start, ++at)) as string;
    }
    if (c === "[") return list("]");
    const word = /^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\w+)/.exec(answer.slice(at, at + 80))?.[0] ?? fail();
    at += word.length;
    if (word === "null" || word === "None") return null;
    if (word === "true" || word === "True") return true;
    if (word === "false" || word === "False") return false;
    if (/^-?\d/.test(word)) return Number(word);
    if (answer[at] !== "(") return fail();
    const given = list(")");
    const names = fields.get(word) ?? [];
    return Object.fromEntries(given.map((one, i) => [names[i] ?? `field${i}`, one]));
  };
  return value();
}

/** OP.GG knows no such player, match or champion. */
export class Unknown extends Error {}

/** What a tool of OP.GG's server answers. */
async function call<T>(name: string, given: Record<string, unknown>): Promise<T> {
  const answer = await get(SERVER, async (a) => (await a.json()) as { result?: { content?: { text?: string }[] }; error?: { message?: string } }, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: given } }),
  });
  if (answer.error) {
    if (/not found|unknown/i.test(answer.error.message ?? "")) throw new Unknown(answer.error.message);
    throw new Error(answer.error.message ?? "OP.GG refused");
  }
  const said = answer.result?.content?.[0]?.text;
  if (!said) throw new Error("OP.GG answered nothing");
  return read(said) as T;
}

/** The servers of the game, as OP.GG names them, with the players' words. */
export const REGIONS: readonly (readonly [string, string])[] = [
  ["EUW", "Europe West"],
  ["NA", "North America"],
  ["KR", "Korea"],
  ["EUNE", "Europe Nordic & East"],
  ["JP", "Japan"],
  ["BR", "Brazil"],
  ["LAN", "Latin America North"],
  ["LAS", "Latin America South"],
  ["OCE", "Oceania"],
  ["TR", "Türkiye"],
  ["RU", "Russia"],
  ["SEA", "Southeast Asia"],
  ["TW", "Taiwan"],
  ["VN", "Vietnam"],
  ["ME", "Middle East"],
];
export const regionName = (region: string): string => REGIONS.find(([key]) => key === region)?.[1] ?? region;

/** Who the person is: their Riot ID, and the server that they play on. */
export type Me = { name: string; tag: string; region: string };

/** A Riot ID, "Hide on bush#KR1", as its two parts. */
export function riotId(typed: string): { name: string; tag: string } | undefined {
  const m = /^\s*([^#]{1,32}?)\s*#\s*([^#\s][^#]{0,15}?)\s*$/.exec(typed);
  return m ? { name: m[1]!, tag: m[2]! } : undefined;
}

export type Profile = Me & {
  level: number;
  icon?: string;
  /** "Diamond 1 · 75 LP", when the player is ranked in solo queue. */
  rank?: string;
  won?: number;
  lost?: number;
  /** When OP.GG last read the player's matches from Riot. */
  updated?: number;
};

type Rank = { tier: string | null; division: number | null; lp?: number | null } | null;
const TOP = ["MASTER", "GRANDMASTER", "CHALLENGER"];
const title = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

/** "Diamond 1", "Master". */
export const rankOf = (rank: Rank | undefined): string | undefined => (rank?.tier ? (TOP.includes(rank.tier) || !rank.division ? title(rank.tier) : `${title(rank.tier)} ${rank.division}`) : undefined);

type ProfileAnswer = {
  data: {
    summoner: {
      level: number | null;
      game_name: string;
      tagline: string;
      updated_at: string | null;
      profile_image_url: string | null;
      league_stats: { game_type: string; tier_info: Rank; win: number | null; lose: number | null }[] | null;
    };
  };
};

export async function fetchProfile(me: Me): Promise<Profile> {
  const { summoner } = (
    await call<ProfileAnswer>("lol_get_summoner_profile", {
      game_name: me.name,
      tag_line: me.tag,
      region: me.region,
      desired_output_fields: ["data.summoner.{level,game_name,tagline,updated_at,profile_image_url}", "data.summoner.league_stats[].{game_type,win,lose}", "data.summoner.league_stats[].tier_info.{tier,division,lp}"],
    })
  ).data;
  const solo = summoner.league_stats?.find((s) => s.game_type === "SOLORANKED");
  const rank = rankOf(solo?.tier_info);
  const icon = /profileIcon(\d+)/.exec(summoner.profile_image_url ?? "")?.[1];
  return {
    name: summoner.game_name,
    tag: summoner.tagline,
    region: me.region,
    level: summoner.level ?? 0,
    ...(icon ? { icon } : {}),
    ...(rank ? { rank: `${rank} · ${solo?.tier_info?.lp ?? 0} LP`, won: solo?.win ?? 0, lost: solo?.lose ?? 0 } : {}),
    ...(summoner.updated_at ? { updated: Date.parse(summoner.updated_at) } : {}),
  };
}

/** How many servers are asked at the same time for a player. */
const AT_ONCE = 5;

/**
 * The profiles with a Riot ID, on every server that has one, the highest level first: the person types their name and no
 * server. It fails only when no server had the player and one of them did not answer.
 */
export async function findPlayer(name: string, tag: string): Promise<Profile[]> {
  const found: Profile[] = [];
  let failed: unknown;
  for (let i = 0; i < REGIONS.length; i += AT_ONCE) {
    await Promise.all(
      REGIONS.slice(i, i + AT_ONCE).map(([region]) =>
        fetchProfile({ name, tag, region }).then(
          (p) => void found.push(p),
          (error) => {
            if (!(error instanceof Unknown)) failed = error;
          },
        ),
      ),
    );
  }
  if (found.length === 0 && failed) throw failed;
  return found.sort((a, b) => b.level - a.level);
}

/** The names of the queues. One that this list lacks is written from OP.GG's own word. */
const QUEUES: Record<string, string> = { SOLORANKED: "Ranked Solo", FLEXRANKED: "Ranked Flex", RANKED: "Ranked", NORMAL: "Normal", ARAM: "ARAM", ARENA: "Arena", URF: "URF", CLASH: "Clash" };
export const queueName = (type: string): string => QUEUES[type] ?? type.split("_").map(title).join(" ");

/** A match of the person's list: how they did in it. */
export type Game = {
  id: string;
  /** When it started, as OP.GG writes it: the whole match is asked for with it. */
  created: string;
  at: number;
  queue: string;
  seconds: number;
  won: boolean;
  champion: string;
  championId: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  items: number[];
};

type Stats = {
  kill: number | null;
  death: number | null;
  assist: number | null;
  minion_kill: number | null;
  neutral_minion_kill: number | null;
  gold_earned: number | null;
  champion_level: number | null;
  total_damage_dealt_to_champions: number | null;
  ward_place?: number | null;
  result?: string | null;
};
type Participant = { summoner?: { game_name: string | null; tagline: string | null } | null; champion_id: number; champion_name: string | null; team_key: string; items: number[] | null; stats: Stats; is_target?: boolean | null };
type Head = { id: string; created_at: string; game_type: string; game_length_second: number };

const csOf = (s: Stats): number => (s.minion_kill ?? 0) + (s.neutral_minion_kill ?? 0);
const itemsOf = (p: Participant): number[] => (p.items ?? []).filter((id) => id > 0);

/** The rows of OP.GG's list of matches, as the person's games. */
export function gamesOf(rows: (Head & { participants: Participant[] | null })[]): Game[] {
  return rows.flatMap((row) => {
    const p = row.participants?.[0];
    if (!p) return [];
    return [
      {
        id: row.id,
        created: row.created_at,
        at: Date.parse(row.created_at),
        queue: queueName(row.game_type),
        seconds: row.game_length_second,
        won: p.stats.result === "WIN",
        champion: p.champion_name ?? "Unknown",
        championId: p.champion_id,
        kills: p.stats.kill ?? 0,
        deaths: p.stats.death ?? 0,
        assists: p.stats.assist ?? 0,
        cs: csOf(p.stats),
        items: itemsOf(p),
      },
    ];
  });
}

/** The person's newest 20 matches that OP.GG has. */
export async function fetchGames(me: Me): Promise<Game[]> {
  const answer = await call<{ data: { game_history: (Head & { participants: Participant[] | null })[] | null } }>("lol_list_summoner_matches", { game_name: me.name, tag_line: me.tag, region: me.region, limit: 20, desired_output_fields: ["data.game_history"] });
  return gamesOf(answer.data.game_history ?? []);
}

type Detail = Head & {
  average_tier_info: Rank;
  teams: { key: string; game_stat: { is_win: boolean; champion_kill: number | null; gold_earned: number | null; tower_kill: number | null; dragon_kill: number | null; baron_kill: number | null }; participants: Participant[] }[];
};

/** The order of the roles in a team, as the game's own scoreboard has it. */
const ROLES = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];

/** A match of OP.GG's as Moyo draws it, for the player of `riot` when they are in it. */
export function matchOf(d: Detail, riot?: { name: string; tag: string }): Match {
  const same = (a: string | null | undefined, b: string) => (a ?? "").replaceAll(" ", "").toLowerCase() === b.replaceAll(" ", "").toLowerCase();
  const place = (p: Participant & { position?: string | null }) => (ROLES.indexOf(p.position ?? "") + ROLES.length + 1) % (ROLES.length + 1);
  const rank = rankOf(d.average_tier_info);
  return {
    queue: queueName(d.game_type),
    seconds: d.game_length_second,
    at: Date.parse(d.created_at),
    ...(rank ? { rank } : {}),
    lanes: d.teams.length === 2 && d.teams.every((t) => t.participants.length === 5 && ROLES.every((role) => t.participants.some((p) => (p as { position?: string | null }).position === role))),
    teams: d.teams.map(
      (t): Team => ({
        won: t.game_stat.is_win,
        kills: t.game_stat.champion_kill ?? 0,
        gold: t.game_stat.gold_earned ?? 0,
        towers: t.game_stat.tower_kill ?? 0,
        dragons: t.game_stat.dragon_kill ?? 0,
        barons: t.game_stat.baron_kill ?? 0,
        players: [...t.participants]
          .sort((a, b) => place(a) - place(b))
          .map(
            (p): Player => ({
              name: p.summoner?.game_name || p.champion_name || "Unknown",
              champion: p.champion_name ?? "Unknown",
              id: p.champion_id,
              kills: p.stats.kill ?? 0,
              deaths: p.stats.death ?? 0,
              assists: p.stats.assist ?? 0,
              cs: csOf(p.stats),
              damage: p.stats.total_damage_dealt_to_champions ?? 0,
              gold: p.stats.gold_earned ?? 0,
              level: p.stats.champion_level ?? 0,
              wards: p.stats.ward_place ?? 0,
              items: itemsOf(p),
              ...(riot && same(p.summoner?.game_name, riot.name) && same(p.summoner?.tagline, riot.tag) ? { me: true } : {}),
            }),
          ),
      }),
    ),
  };
}

/** A whole match. */
export async function fetchMatch(game: { id: string; created: string }, me: Me): Promise<Match> {
  const answer = await call<{ data: { game_detail: Detail } }>("lol_get_summoner_game_detail", {
    region: me.region,
    game_id: game.id,
    created_at: game.created,
    desired_output_fields: [
      "data.game_detail.{id,created_at,game_type,game_length_second}",
      "data.game_detail.average_tier_info.{tier,division}",
      "data.game_detail.teams[].{key}",
      "data.game_detail.teams[].game_stat.{is_win,champion_kill,gold_earned,tower_kill,dragon_kill,baron_kill}",
      "data.game_detail.teams[].participants[].{champion_id,champion_name,position,team_key,items[]}",
      "data.game_detail.teams[].participants[].summoner.{game_name,tagline}",
      "data.game_detail.teams[].participants[].stats.{kill,death,assist,minion_kill,neutral_minion_kill,gold_earned,champion_level,total_damage_dealt_to_champions,ward_place}",
    ],
  });
  return matchOf(answer.data.game_detail, me);
}

const SITE = "https://op.gg/lol";

/** A player's page on OP.GG, where "Update" reads their newest matches from Riot. */
export const pageOf = (me: Me): string => `${SITE}/summoners/${me.region.toLowerCase()}/${encodeURIComponent(me.name)}-${encodeURIComponent(me.tag)}`;

/** A match's page on OP.GG. */
export const matchPage = (game: { id: string; at: number }, me: Me): string => `${pageOf(me)}/matches/${encodeURIComponent(game.id)}/${game.at}`;

/** The match that an address of OP.GG names, with the player whose page it is on. */
export function matchOfAddress(url: string): { game: { id: string; created: string; at: number }; me: Me } | undefined {
  const m = /^https:\/\/(?:www\.)?op\.gg\/lol\/summoners\/([a-z]{2,5})\/([^/?#]+)\/matches\/([^/?#]+)\/(\d{12,14})/.exec(url);
  if (!m) return undefined;
  try {
    const who = decodeURIComponent(m[2]!);
    const dash = who.lastIndexOf("-");
    if (dash < 1) return undefined;
    const at = Number(m[4]);
    return { game: { id: decodeURIComponent(m[3]!), created: new Date(at).toISOString(), at }, me: { name: who.slice(0, dash), tag: who.slice(dash + 1), region: m[1]!.toUpperCase() } };
  } catch {
    return undefined;
  }
}

const LANES = { TOP: "Top", JUNGLE: "Jungle", MID: "Mid", ADC: "Bot", SUPPORT: "Support" } as Record<string, string>;

type Analysis = {
  data: {
    summary: { average_stats: { win_rate: number | null; pick_rate: number | null; ban_rate: number | null } | null; positions: { name: string; stats: { role_rate: number | null } | null }[] | null };
    core_items?: { ids: number[] | null } | null;
    boots?: { ids: number[] | null } | null;
    runes?: { primary_rune_names: string[] | null; secondary_page_name: string | null } | null;
    skill_masteries?: { ids: string[] | null } | null;
    strong_counters?: { champion_name: string }[] | null;
    weak_counters?: { champion_name: string }[] | null;
  };
};

/** A champion's name as OP.GG's server takes it: "Kai'Sa" is KAISA, "Dr. Mundo" DR_MUNDO, "Nunu & Willump" NUNU. */
export const keyOf = (name: string): string =>
  name
    .replace(/ & .*/, "")
    .replace(/['’.]/g, "")
    .replaceAll(" ", "_")
    .toUpperCase();

/** How a champion does in ranked matches, in the role that it is played in most, and what its players choose there. */
export async function fetchBuild(champion: string): Promise<Build | undefined> {
  const ask = (position: string) =>
    call<Analysis>("lol_get_champion_analysis", {
      game_mode: "ranked",
      champion: keyOf(champion),
      position,
      desired_output_fields: [
        "data.summary.average_stats.{win_rate,pick_rate,ban_rate}",
        "data.summary.positions[].name",
        "data.summary.positions[].stats.{role_rate}",
        "data.core_items.{ids[]}",
        "data.boots.{ids[]}",
        "data.runes.{primary_rune_names[],secondary_page_name}",
        "data.skill_masteries.{ids[]}",
        "data.strong_counters[].{champion_name}",
        "data.weak_counters[].{champion_name}",
      ],
    });
  const words: Record<string, string> = { TOP: "top", JUNGLE: "jungle", MID: "mid", ADC: "adc", SUPPORT: "support" };
  const first = await ask("mid");
  const best = [...(first.data.summary.positions ?? [])].sort((a, b) => (b.stats?.role_rate ?? 0) - (a.stats?.role_rate ?? 0))[0]?.name;
  if (!best || !words[best]) return undefined;
  const { data } = best === "MID" ? first : await ask(words[best]);
  const s = data.summary.average_stats;
  if (!s?.win_rate) return undefined;
  const names = (list: { champion_name: string }[] | null | undefined) => (list ?? []).slice(0, 3).map((c) => c.champion_name);
  return {
    role: LANES[best]!,
    win: s.win_rate * 100,
    pick: (s.pick_rate ?? 0) * 100,
    ban: (s.ban_rate ?? 0) * 100,
    runes: [data.runes?.primary_rune_names?.[0], data.runes?.secondary_page_name].filter((r): r is string => !!r),
    skills: data.skill_masteries?.ids ?? [],
    items: data.core_items?.ids ?? [],
    ...(data.boots?.ids?.[0] ? { boots: data.boots.ids[0] } : {}),
    strong: names(data.strong_counters),
    weak: names(data.weak_counters),
  };
}
