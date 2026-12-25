// What the cards and the views share: the shapes of a match, a champion, an item and a tier list, and the words made of their
// numbers. The components import this file, so it fetches nothing and names no host.

/** Where a small picture is on a sheet: a card carries 4 pictures at most, so many icons travel as one (`pictures.ts`). */
export type Sheet = {
  /** Which of the card's pictures it is. */
  at: number;
  /** How many icons it holds, and how many a row of it holds. */
  count: number;
  across: number;
};

export type Player = {
  name: string;
  champion: string;
  /** The champion's number at Riot. */
  id: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  damage: number;
  gold: number;
  level: number;
  /** The wards that they placed. */
  wards?: number;
  items: number[];
  /** The player that the match is shown for. */
  me?: boolean;
};

export type Team = { won: boolean; kills: number; gold: number; towers: number; dragons: number; barons: number; players: Player[] };

/** A whole match, as the pane and the card draw it. */
export type Match = {
  /** "Ranked Solo", "ARAM". */
  queue: string;
  seconds: number;
  /** When it started, in milliseconds since 1970. */
  at: number;
  /** The average rank of its players, "Diamond 1", when OP.GG says it. */
  rank?: string;
  /** The roles are known: the players of the two teams at one place played the same lane, from Top to Support. */
  lanes?: boolean;
  teams: Team[];
};

/** The props of a match's card. The icons that `champions` and `items` name are in the sheets, in the order of `icons`. */
export type MatchCard = Match & { champions?: Sheet; items?: Sheet; icons?: number[] };

export type Effect = { name: string; text: string };

export type Item = {
  name: string;
  cost?: number;
  sell?: number;
  /** "+36 attack damage". */
  stats: string[];
  effects: Effect[];
  /** "Limited to 1 Spellblade item." */
  limit?: string;
  /** The names of the items that it is built from, and the gold that joins them. */
  recipe: string[];
  combine?: number;
  parts?: Sheet;
};

export type Ability = {
  /** "P" for the passive, then Q, W, E and R. */
  key: string;
  name: string;
  text: string;
  cost?: string;
  cooldown?: string;
  /** What grows with the ability's rank: "Magic damage", "40 / 60 / 80 (+ 40% AP)". */
  levels: { name: string; value: string }[];
  /** Its place on the sheet of icons: none for one that the wiki draws in another way. */
  icon?: number;
};

/** A base value at level 1, and what each level adds. */
export type Base = { name: string; at1: number; grows?: number; percent?: boolean };

export type Build = {
  role: string;
  win: number;
  pick: number;
  ban: number;
  /** The names of the runes, the keystone first, then the second page. */
  runes: string[];
  skills: string[];
  items: number[];
  boots?: number;
  strong: string[];
  weak: string[];
};

export type Champion = { name: string; title: string; roles: string[]; abilities: Ability[]; stats: Base[]; build?: Build; icons?: Sheet; items?: Sheet };
/** A champion's card: where its painting and its square portrait are among its pictures. */
export type ChampionCard = Champion & { painting?: number; square?: number };

export type Tier = { champion: string; /** Its role, in a list of all the roles. */ lane?: string; tier: string; win: number; delta: number; pick: number; ban: number; games: number };

export type Tiers = { lane: string; rank: string; patch: string; region?: string; average?: number; rows: Tier[]; icons?: Sheet };

/** The most bytes of a card's props, a little under Moyo's 8 KB. */
export const MOST_PROPS = 7900;

/** The bytes of a value as JSON in UTF-8. */
export const bytesOf = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

/** 12345 as "12.3k", 850 as "850". */
export const short = (n: number): string => (n < 1000 ? String(Math.round(n)) : n < 100_000 ? `${(n / 1000).toFixed(1)}k` : n < 1_000_000 ? `${Math.round(n / 1000)}k` : `${(n / 1_000_000).toFixed(1)}M`);

/** 1381 seconds as "23:01". */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** The kills and the assists for each death, "4.5", or "Perfect" with no death. */
export const ratio = (p: Pick<Player, "kills" | "deaths" | "assists">): string => (p.deaths === 0 ? "Perfect" : ((p.kills + p.assists) / p.deaths).toFixed(1));

/** The part of a team's kills that a player took part in, in percent. */
export const share = (p: Player, team: Team): number => (team.kills === 0 ? 0 : Math.min(100, Math.round((100 * (p.kills + p.assists)) / team.kills)));

/** The player that a match is shown for, with their team: none when it is shown for nobody. */
export function shownFor(m: Match): { player: Player; team: Team } | undefined {
  for (const team of m.teams) for (const player of team.players) if (player.me) return { player, team };
  return undefined;
}

/** One number of a player beside the same number of who they are measured against. */
export type Measure = { name: string; mine: number; theirs: number; percent?: boolean };

/**
 * What the player of a match did, measured: against the player of the same lane where the roles are known, and against the average of
 * the other players elsewhere (ARAM, Arena). A number alone says little: 114 minions is a lead in one match and a loss in another.
 */
export function measured(m: Match): { rival?: Player; rows: Measure[] } | undefined {
  const shown = shownFor(m);
  if (!shown) return undefined;
  const { player, team } = shown;
  const place = team.players.indexOf(player);
  const facing = m.lanes ? m.teams.find((t) => t !== team) : undefined;
  const rival = facing?.players[place];
  const others = rival ? [{ p: rival, t: facing! }] : m.teams.flatMap((t) => t.players.filter((p) => p !== player).map((p) => ({ p, t })));
  if (others.length === 0) return undefined;
  const row = (name: string, of: (p: Player, t: Team) => number, percent?: boolean): Measure => ({ name, mine: of(player, team), theirs: Math.round(others.reduce((sum, o) => sum + of(o.p, o.t), 0) / others.length), ...(percent ? { percent } : {}) });
  const joined = row("kills joined", share, true);
  const damage = row("damage", (p) => p.damage);
  const gold = row("gold", (p) => p.gold);
  if (!rival) return { rows: [damage, gold, joined] };
  // A support takes few minions by design: what they saw and the fights that they joined say more.
  return { rival, rows: place === 4 ? [damage, joined, row("wards", (p) => p.wards ?? 0)] : [damage, gold, row("CS", (p) => p.cs)] };
}

/** "Victory", "Defeat", or "Remake" for a match that ended in its first five minutes. */
export const outcome = (m: Match, won: boolean): string => (remade(m.seconds, m.queue) ? "Remake" : won ? "Victory" : "Defeat");
export const remade = (seconds: number, queue: string): boolean => seconds < 300 && queue !== "Arena";

/** The day of a time, "23 Dec 2026", as the reader's device counts days. */
export function dayOf(at: number): string {
  const d = new Date(at);
  return `${d.getDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]} ${d.getFullYear()}`;
}

/** How long ago a time was, in a few words. */
export function agoOf(at: number, now: number): string {
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  const minutes = Math.round((now - at) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return say(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return say(hours, "hour");
  return say(Math.round(hours / 24), "day");
}

/** A base value at a level: what a level adds grows a little with each one, by Riot's own rule. */
export const atLevel = (base: Base, level: number): number => base.at1 + (base.grows ?? 0) * (level - 1) * (0.7025 + 0.0175 * (level - 1));
