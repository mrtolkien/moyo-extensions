// A move of a fighting game as this extension keeps it, draws it and shares it. The values stay the wiki's own words, since each
// game writes them its way: `3(9)3`, `KD +44`, `-8(-6)`, `until landing`. Nothing here fetches: a shared card's component imports this file.

import type { Face } from "./faces";

/** A name and its value: what a game records past the values that most games have. */
export type Fact = [name: string, value: string];

/** One move, or one version of a move that has several. A value that the wiki lacks is left out. */
export type Move = {
  /** Its input as the game's page writes it, in numpad directions where it uses them: `236HP`, `[4]6P~P`, `c.MP`, `U+F+1,1`. */
  input: string;
  name: string;
  /** Which version of the move: `Level 3`, `V-Trigger 1`, `Diagonal Jump`. */
  version?: string;
  section: string;
  startup?: string;
  active?: string;
  recovery?: string;
  total?: string;
  hit?: string;
  block?: string;
  /** One advantage for both, in a game whose page makes no difference between them. */
  advantage?: string;
  damage?: string;
  guard?: string;
  cancel?: string;
  invincible?: string;
  more?: Fact[];
  notes?: string;
  /** The wiki's files that show the move, by name: pictures, GIFs, and a video for a few. Then those that show its hitboxes. */
  pictures?: string[];
  boxes?: string[];
};

/** A picture that travels with a card: the move, or its hitboxes. One with `ms` is a sheet of a GIF's frames, one under another, each shown that long. */
export type CardMedia = { is: "move" | "boxes"; width: number; height: number; at: number; ms?: number[] };

/** A game's logo: its picture's size, and the part of it that is drawn, as its left, its top, its width and its height. One in black needs a `light` ground. */
export type Logo = { width: number; height: number; cut: [number, number, number, number]; light?: boolean };

/** What a shared card carries for its component: the move, how many pictures (`count`), and which of the card's pictures (`at`) shows what. `short` is the game's name where few letters fit. */
export type CardProps = { game: string; short?: string; who: string; move: Move; media?: CardMedia[]; face?: Face & { at: number; caption?: number }; logo?: Logo & { at: number }; count?: number };

/** The first number of a value: `-8` of `-8(-6)`, 44 of `KD +44`. */
export function numberIn(value: string | undefined): number | undefined {
  // "1st= -8" and "Hit 2: -22" count the hits first: that number is no advantage.
  value = value?.replace(/\b\d+(?:st|nd|rd|th)\b|\bhits? \d+(?:-\d+)?t?\s*:|\b\d+ hits\b|^\s*1:/gi, "");
  // Tekken's pages write the sign after the number: `6-`.
  const after = /^\s*(\d+)\s*([+-])(?!\s*\d)/.exec((value ?? "").replace(/−|–/g, "-"));
  if (after) return Number(`${after[2]}${after[1]}`);
  const found = /(?:^|[^\d.])([+-]?\d+)(?![\d.])/.exec(` ${value ?? ""}`.replace(/−|–/g, "-").replace(/±/g, ""));
  return found ? Number(found[1]) : undefined;
}

/** How an advantage is for the one who attacks: `bad` where the opponent can punish it, which only some games' normals settle (`punish`). */
export type Standing = "good" | "even" | "bad";
const PUNISH: Record<string, number> = { "Street Fighter 6": -4, "Street Fighter V": -3 };
export function standingOf(value: string, game: string, on: "hit" | "block"): Standing {
  const n = numberIn(value);
  if (n === undefined || n === 0) return "even";
  if (n > 0) return "good";
  return on === "block" && n <= (PUNISH[game] ?? -Infinity) ? "bad" : "even";
}

/** A name with its version, for a title: "Jumping Medium · Level 3". */
export const titleOf = (move: Move): string => [move.name, move.version].filter((s) => s !== undefined && s !== "").join(" · ");

/** The five values that lists and cards draw as numbers, each with its short name. */
export const NUMBERS = [
  ["startup", "Startup"],
  ["active", "Active"],
  ["recovery", "Recovery"],
  ["hit", "On hit"],
  ["block", "On block"],
  ["advantage", "Advantage"],
  ["damage", "Damage"],
] as const;
export type NumberName = (typeof NUMBERS)[number][0];

/** A stretch of a move's frames. */
export type Stretch = { is: "startup" | "active" | "gap" | "recovery"; frames: number };

/** The active frames as stretches: `3(9)3` is 3 active, 9 between, 3 active. None when the text says more than frames ("until land"). */
export function activeStretches(text: string): Stretch[] | undefined {
  const inner = /^\[([^[\]]*)\]$/.exec(text.trim())?.[1] ?? text.trim();
  const found: Stretch[] = [];
  let left = inner;
  while (left !== "") {
    const part = /^\s*(?:\((\d+)\)|(\d+)x(\d+)|(\d+)|[,+])\s*/.exec(left);
    if (!part) return undefined;
    left = left.slice(part[0].length);
    if (part[1]) found.push({ is: "gap", frames: Number(part[1]) });
    else if (part[2]) found.push({ is: "active", frames: Number(part[2]) * Number(part[3]) });
    else if (part[4]) found.push({ is: "active", frames: Number(part[4]) });
  }
  return found.some((s) => s.is === "active") ? found : undefined;
}

/** The counts of frames that a value gives: `26(31)` is 26, and 31 in another case. */
const framesOf = (value: string | undefined): number[] => {
  const found = /^(\d+)(?:\s*[([](\d+)[)\]])?$/.exec(value?.trim() ?? "");
  return found ? found.slice(1).flatMap((n) => (n === undefined ? [] : [Number(n)])) : [];
};

/**
 * The move's frames from its first to its last, for the bar that draws them; none when the wiki's numbers do not add up to its total, so that
 * a bar is never a guess. Games count a startup in two ways: up to the first active frame, or with it. The total tells which one.
 */
export function stretchesOf(move: Move): Stretch[] | undefined {
  const total = framesOf(move.total)[0];
  if (total === undefined || total > 400) return undefined;
  // A projectile has no active frames of its own: it leaves on the last frame of the startup. A taunt or a dash hits nothing at all.
  const thrown = move.active === undefined;
  if (thrown && !(move.damage ?? move.hit ?? move.block ?? move.advantage ?? move.guard)) return undefined;
  const active: Stretch[] | undefined = thrown ? [] : activeStretches(move.active!);
  if (!active) return undefined;
  const middle = active.reduce((n, s) => n + s.frames, 0);
  for (const startup of framesOf(move.startup))
    for (const recovery of framesOf(move.recovery))
      for (const before of thrown ? [startup] : [startup, startup - 1])
        if (before >= 0 && before + middle + recovery === total) return ([{ is: "startup", frames: before }, ...active, { is: "recovery", frames: recovery }] as Stretch[]).filter((s) => s.frames > 0);
  return undefined;
}

/** The games that number their buttons, and name their directions with letters: `B12` and `d/f+1`. */
export const numbersButtons = (game: string): boolean => /^(Mortal Kombat|Tekken|Thrill Kill)/.test(game);
