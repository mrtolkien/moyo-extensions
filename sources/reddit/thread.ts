// What a card of a Reddit post or comment draws, and the words that it writes from it. The card's component imports this file, so it
// names no host and fetches nothing.

/** A piece of a text: a paragraph, a title, words quoted from another, an item of a list, or lines of code. */
export type Block = { is: "text" | "title" | "quote" | "item" | "code"; text: string };

/** Which of the card's pictures draws the post's or the comment's own, and what it stands for. */
export type Shown = {
  at: number;
  /** Its width over its height. */
  ratio: number;
  /** How many pictures the post holds, when it holds more than this one. */
  of?: number;
  /** The picture is the first image of a video, which lasts so many seconds (0 when Reddit does not say). */
  video?: number;
  /** The picture holds a wide video between two black bars, as YouTube makes it. */
  barred?: boolean;
};

/** The values of a post, as Reddit gave them when the link was written. */
export type Post = {
  is: "post";
  /** "r/pics", or "u/ana" for a post on a person's own page. */
  community: string;
  author?: string;
  title: string;
  body: Block[];
  score?: number;
  comments?: number;
  /** When it was written, in milliseconds since 1970. */
  on?: number;
  adult?: boolean;
  /** Reddit covers its picture and its text, as it does for a spoiler: the card says so, and carries neither. */
  covered?: boolean;
  /** The site that the post leads to. */
  site?: string;
  /** Which of the card's pictures is the community's icon. */
  icon?: number;
  picture?: Shown;
};

/** The values of a comment, with the comment that it answers. */
export type Comment = {
  is: "comment";
  community: string;
  /** The title of its post. */
  title: string;
  author?: string;
  body: Block[];
  parent?: { author?: string; body: Block[] };
  score?: number;
  on?: number;
  /** Which of the card's pictures is the writer's. */
  icon?: number;
  picture?: Shown;
};

export type Thread = Post | Comment;

/** A count as Reddit writes it: `950`, `2.4k`, `216k`, `1.1m`, and `-11`. */
export function countWords(n: number): string {
  const size = Math.abs(n);
  if (size < 1000) return String(n);
  const [by, unit] = size < 999_500 ? [1000, "k"] : [1_000_000, "m"];
  const value = n / by;
  return `${Math.abs(value) >= 99.95 ? Math.round(value) : value.toFixed(1).replace(/\.0$/, "")}${unit}`;
}

/** How long ago, in Reddit's short words: `now`, `12m`, `3h`, `5d`, `4mo`, `14y`. */
export function agoWords(on: number, now: number): string {
  const minutes = Math.floor((now - on) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  return days < 365 ? `${Math.min(11, Math.floor(days / 30.4))}mo` : `${Math.floor(days / 365.25) || 1}y`;
}

/** A video's length: `0:44`, `12:05`, `1:02:03`. */
export function lengthWords(seconds: number): string {
  const s = Math.round(seconds);
  const two = (n: number) => String(n).padStart(2, "0");
  const minutes = Math.floor(s / 60);
  return minutes < 60 ? `${minutes}:${two(s % 60)}` : `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(s % 60)}`;
}

/** The blocks as one line of words, for the plain card. */
export const plainWords = (blocks: Block[]): string => blocks.map((b) => b.text).join(" ").replace(/\s+/g, " ").trim();
