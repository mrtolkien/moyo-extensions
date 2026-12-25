// What Reddit's page for other sites (`embed.reddit.com`) says of a post or a comment. Reddit makes that page for a frame on a
// website and does not describe it, so each value is read alone: one that is gone leaves its place empty. A page with no post, for
// one that was deleted or that only members see, gives none, and the link then keeps Moyo's own card.
import type { Block, Comment, Post } from "./thread";

/** What a link names: a post, one of its comments, and where it stands (`r/pics`, `user/ana`), which a short address leaves out. */
export type Named = { post: string; comment?: string; place?: string };

/** The post or the comment that an address names, or none for a short address or another page. */
export function namedBy(url: string): Named | undefined {
  const at = /^https:\/\/([a-z.]+)(\/[^?#]*)/.exec(url);
  if (!at) return undefined;
  const [, host, path] = at as unknown as [string, string, string];
  if (host === "redd.it") {
    const post = /^\/([a-z0-9]{2,12})\/?$/.exec(path)?.[1];
    return post ? { post } : undefined;
  }
  if (!/^(www\.|old\.)?reddit\.com$/.test(host)) return undefined;
  // `/comments/<post>/<words>/<comment>` from the site, and `/comments/<post>/comment/<comment>` from its apps.
  const m = /^(?:\/(r|u|user)\/([\w-]+))?\/comments\/([a-z0-9]{2,12})(?:\/[^/]*(?:\/([a-z0-9]{2,16}))?)?\/?$/.exec(path);
  return m ? { post: m[3]!, ...(m[4] ? { comment: m[4] } : {}), ...(m[2] ? { place: `${m[1] === "r" ? "r" : "user"}/${m[2]}` } : {}) } : undefined;
}

/** Whether an address is one that Reddit's apps share, which names nothing by itself. */
export const isShare = (url: string): boolean => /^https:\/\/(www\.)?reddit\.com\/(r|u|user)\/[\w-]+\/s\/\w+/.test(url);

/**
 * The address of the page that draws `named` on other sites, in the words of `language`. Reddit finds a post by its ID under any
 * community's name, and only the icon is then the wrong one: `r/reddit.com`, its first community, stands for a place that is not known.
 */
export function pageOf(named: Named, language?: string): string {
  const asks = [...(named.comment ? ["context=1", "depth=1", "showtitle=true"] : []), ...(language ? [`locale=${language}`] : [])];
  return `https://embed.reddit.com/${named.place ?? "r/reddit.com"}/comments/${named.post}/${named.comment ? `comment/${named.comment}/` : ""}${asks.length > 0 ? `?${asks.join("&")}` : ""}`;
}

/** Words that are frequent in one language's titles and rare in the others'. */
const WORDS: Record<string, string> = {
  fr: "le les des du une est et dans pour que qui sur pas avec vous je ce au aux mon ma mes votre vos il elle nous ça été sont",
  es: "el los las una es y en para que por con del mi mis su se lo al como más pero este esta hay qué",
  "pt-BR": "o os as um uma é e em para que por com do da dos das meu minha não no na se mais ao você isso pro pra",
  de: "der die das und ist ich nicht ein eine einen mit für auf von zu im den dem wie was wir sie auch bei mein meine habe",
  it: "il gli che di è per non una sono con della del ho mi lo si come più nel alla questo questa",
  nl: "de het een en van ik niet op te dat voor met zijn mijn is wat aan bij ook naar",
  pl: "nie się w z na jest że do to jak co po za czy ale mam od przez",
  sv: "och att det är som en på för av med jag inte har till den om vad ett",
  tr: "bir ve bu için ne da de mi çok ile var gibi neden nasıl ben",
};
const LETTERS: [RegExp, string][] = [[/[\u3040-\u30ff]/, "ja"], [/[\uac00-\ud7af]/, "ko"], [/[\u4e00-\u9fff]/, "zh-Hans"], [/[іїєґ]/i, "uk"], [/[\u0400-\u04ff]/, "ru"], [/[\u0370-\u03ff]/, "el"], [/[\u0600-\u06ff]/, "ar"], [/[\u0590-\u05ff]/, "he"], [/[\u0900-\u097f]/, "hi"], [/[\u0e00-\u0e7f]/, "th"]];

/** The language that a title is most likely written in, or none when its words do not say. */
export function languageOf(title: string): string | undefined {
  const letters = LETTERS.find(([sign]) => sign.test(title));
  if (letters) return letters[1];
  const words = title.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  let best: { language: string; count: number } | undefined;
  for (const [language, list] of Object.entries(WORDS)) {
    const known = new Set(list.split(" "));
    const count = words.filter((w) => known.has(w)).length;
    if (count > (best?.count ?? 0)) best = { language, count };
  }
  return best?.language;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** The words of a piece of HTML, with `&amp;` and the like undone. */
export function decoded(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (all, ten?: string, hex?: string, name?: string) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? all;
    const code = ten ? Number(ten) : parseInt(hex!, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

const bare = (html: string): string => decoded(html.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();

const attribute = (tag: string, name: string): string | undefined => {
  const value = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
  return value === undefined ? undefined : decoded(value);
};

/** What stands in the `div` whose opening tag holds `id="<id>"`. */
function insideOf(html: string, id: string): string | undefined {
  const named = html.indexOf(` id="${id}"`);
  const start = named < 0 ? -1 : html.indexOf(">", named) + 1;
  if (start <= 0) return undefined;
  const tags = /<(\/?)div\b[^>]*>/g;
  tags.lastIndex = start;
  let depth = 1;
  for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
    depth += tag[1] ? -1 : 1;
    if (depth === 0) return html.slice(start, tag.index);
  }
  return undefined;
}

const ENDS_BLOCK = /^(p|li|ul|ol|blockquote|pre|h[1-6]|hr|tr|table|figure|div)$/;

/** The most letters of a text that a card takes: it draws a few lines, and all its values travel in 8 KB. */
const MOST = 700;

/** A text of Reddit's as blocks. Words behind a spoiler's cover stay hidden, and an image is drawn apart. */
export function blocksOf(html: string, most = MOST): Block[] {
  const blocks: Block[] = [];
  const lists: number[] = [];
  let text = "";
  let quoted = 0;
  let code = false;
  let title = false;
  let item = "";
  let left = most;
  // The name of the element that covers a spoiler, and how many of the same name are open in it.
  let cover: { name: string; open: number } | undefined;
  const end = () => {
    const words = code ? decoded(text).replace(/^\n+|\s+$/g, "") : decoded(text).replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
    text = "";
    if (!words || left <= 0) return;
    const cut = words.length > left ? `${words.slice(0, left).trimEnd()}…` : words;
    left -= words.length;
    blocks.push({ is: code ? "code" : title ? "title" : quoted ? "quote" : item ? "item" : "text", text: item && !code ? `${item} ${cut}` : cut });
    // A second paragraph of one item stands under its first, with no mark of its own.
    item = "";
  };
  for (const [all, close, tag, words] of html.matchAll(/<(\/?)([a-z][a-z0-9-]*)[^>]*>|<!--[\s\S]*?-->|([^<]+)/gi)) {
    if (words !== undefined) {
      if (!cover) text += code ? words : words.replace(/\s+/g, " ");
      continue;
    }
    if (!tag) continue;
    const name = tag.toLowerCase();
    if (cover) {
      if (name === cover.name) cover.open += close ? -1 : 1;
      if (cover.open === 0) cover = undefined;
      continue;
    }
    if (!close && (name === "shreddit-spoiler" || /md-spoiler-text/.test(all))) {
      cover = { name, open: 1 };
      text += "[spoiler]";
      continue;
    }
    if (name === "br") text += "\n";
    if (name === "td" || name === "th") text += close ? "  " : "";
    if (!ENDS_BLOCK.test(name)) continue;
    end();
    if (name === "blockquote") quoted += close ? -1 : 1;
    if (name === "pre") code = !close;
    if (/^h[1-6]$/.test(name)) title = !close;
    if (name === "ul" || name === "ol") close ? lists.pop() : lists.push(name === "ol" ? 1 : 0);
    if (name === "li") item = close || !lists.length ? "" : lists.at(-1)! > 0 ? `${lists[lists.length - 1]!++}.` : "•";
  }
  end();
  return blocks;
}

/**
 * Whether Reddit covers a post until it is opened, as it does for a spoiler. The page for other sites never says so. The description
 * that Reddit gives for a link's preview does: "Explore this post and more from…" for a post that it shows, and its writer and its
 * votes for one that it covers (read on 2026-12-25). A few plain links have the second one too, and have nothing to cover.
 */
export const isCovered = (description: string | undefined): boolean => /^Posted by .+ - [\d,.]+ votes? and [\d,.]+ comments?/.test(description ?? "");

/** What Reddit's page says of itself for its own counts, as JSON. */
type Counted = {
  post?: { nsfw?: boolean; created_timestamp?: number; url?: string; translation_state?: boolean };
  comment?: { score?: number; created_timestamp?: number; parent_id?: string };
};

function countedOf(html: string): Counted {
  const tag = /<shreddit-screenview-data\s[^>]*>/.exec(html)?.[0];
  try {
    return tag ? (JSON.parse(attribute(tag, "data") ?? "{}") as Counted) : {};
  } catch {
    return {};
  }
}

/** The pictures of a page: their addresses, the widest first. The first that fits a card is drawn. */
export type Pictures = { icon?: string; picture?: string[]; of?: number; video?: number };

/** Reddit gives some images from a second host at times (`cf.preview.redd.it`, seen on 2026-12-25): the first one has them all, under the same signature. */
const firstHost = (address: string): string => address.replace(/^https:\/\/cf\./, "https://");

/** The addresses in an image's tag, the widest first. */
function addressesOf(tag: string): string[] {
  const set = (attribute(tag, "srcset") ?? "").split(/,\s+(?=https:)/).flatMap((part) => {
    const m = /^(\S+)\s+(\d+)[wx]$/.exec(part.trim());
    return m ? [{ src: m[1]!, wide: Number(m[2]) }] : [];
  });
  const src = attribute(tag, "src");
  const sorted = set.sort((a, b) => b.wide - a.wide).map((s) => s.src);
  return (sorted.length > 0 ? sorted : src ? [src] : []).map(firstHost);
}

const imageOf = (html: string): string[] | undefined => {
  for (const [tag] of html.matchAll(/<img\s[^>]*>/g)) {
    const found = addressesOf(tag).filter((a) => /^https:\/\/((external-)?preview|i)\.redd\.it\//.test(a));
    if (found.length > 0) return found;
  }
  return undefined;
};

/** The name in a link to a person's page, or none for a person who left Reddit. */
const personIn = (html: string): string | undefined => {
  const name = /href="https:\/\/www\.reddit\.com\/user\/([\w-]+)\//.exec(html)?.[1];
  return name && !/^\[?deleted\]?$/.test(name) ? name : undefined;
};

/** "r/pics" or "u/ana", from the address of a community or of a post. */
function communityOf(address: string | undefined): string | undefined {
  const m = /reddit\.com\/(r|u|user)\/([\w-]+)/.exec(address ?? "");
  if (!m) return undefined;
  return m[1] === "r" && !m[2]!.startsWith("u_") ? `r/${m[2]}` : `u/${m[2]!.replace(/^u_/, "")}`;
}

/** The tag that carries `data-testid="<id>"`, and what follows it. */
const from = (html: string, id: string): string | undefined => {
  const at = html.indexOf(`data-testid="${id}"`);
  return at < 0 ? undefined : html.slice(html.lastIndexOf("<", at));
};

const scoreIn = (html: string | undefined): number | undefined => {
  const n = /^[\s\S]{0,1200}?<faceplate-number\s[^>]*?number="(-?\d+)"/.exec(html ?? "")?.[1];
  return n === undefined ? undefined : Number(n);
};

/** The site that a post leads to, or none for one that Reddit holds itself. */
function siteOf(address: string | undefined): string | undefined {
  const host = /^https?:\/\/([^/?#:]+)/.exec(address ?? "")?.[1]?.toLowerCase().replace(/^(www|m|amp)\./, "").replace(/^youtu\.be$/, "youtube.com");
  return host && !/(^|\.)(reddit\.com|redd\.it|redditmedia\.com)$/.test(host) ? host.slice(0, 60) : undefined;
}

/** A post as a page gives it. `address` is its own: it names its community, and holds the words of its title as they were written. */
export type Read = { post: Post; pictures: Pictures; address: string; translated: boolean };

/** The post of a page, and its pictures. The page's words may be in any language: only its marks are looked for. */
export function postOf(html: string): Read | undefined {
  const at = html.indexOf('id="embed-title"');
  if (at < 0) return undefined;
  const [head, rest] = [html.slice(html.indexOf('id="embed-container"'), at), html.slice(at)];
  const title = bare(/<(h1|shreddit-embed-title)\b[^>]*>([\s\S]*?)<\/\1>/.exec(rest)?.[2] ?? "");
  const id = /\sid="(t3_[a-z0-9]+)"/.exec(head)?.[1];
  const address = attribute(/<embed-event-handler\s[^>]*>/.exec(head)?.[0] ?? "", "link");
  const community = communityOf(address);
  if (!title || !address || !community) return undefined;
  const counted = countedOf(html).post;
  // The community's own links come first, and a personal page's are a person's too: the writer's is the last one.
  const people = head.split("<a ").filter((link) => personIn(link));
  const author = community.startsWith("u/") ? community.slice(2) : personIn(people.at(-1) ?? "");
  const on = counted?.created_timestamp ?? Date.parse(/<faceplate-timeago\s[^>]*?ts="([^"]+)"/.exec(head)?.[1]?.replace("+0000", "Z") ?? "");
  const comments = /\d{1,3}(?:[ ,.]\d{3})+|\d+/.exec(bare(from(rest, "cta")?.split("</a>")[0] ?? ""))?.[0];
  const site = siteOf(counted?.url);
  const score = scoreIn(from(rest, "upvote"));
  const body = id ? insideOf(rest, `${id}-post-rtjson-content`) : undefined;
  const icon = /<img\s[^>]*>/.exec(from(head, "subreddit-icon")?.split("</a>")[0] ?? "")?.[0];
  const player = /<shreddit-player[\w-]*\s[^>]*>/.exec(rest)?.[0];
  const poster = player && attribute(player, "poster");
  const picture = poster ? [firstHost(poster)] : imageOf(rest);
  const of = new Set(rest.match(/slot="page-\d+"/g)).size;
  return {
    post: {
      is: "post",
      community,
      ...(author ? { author } : {}),
      title: title.slice(0, 300),
      body: body ? blocksOf(body) : [],
      ...(score !== undefined ? { score } : {}),
      ...(comments ? { comments: Number(comments.replace(/\D/g, "")) } : {}),
      ...(on ? { on } : {}),
      ...(counted?.nsfw ? { adult: true } : {}),
      ...(site ? { site } : {}),
    },
    pictures: {
      ...(icon ? { icon: firstHost(attribute(icon, "src") ?? "") } : {}),
      ...(picture ? { picture } : {}),
      ...(of > 1 ? { of } : {}),
      ...(site && /^(((music|gaming)\.)?youtube\.com|vimeo\.com|streamable\.com|twitch\.tv|clips\.twitch\.tv)$/.test(site) ? { video: 0 } : {}),
      ...(player ? { video: Math.round(Number(/"duration":([\d.]+)/.exec(attribute(player, "packaged-media-json") ?? "")?.[1] ?? 0)) } : {}),
    },
    address,
    translated: counted?.translation_state === true,
  };
}

/** The comment `id` of a page, with the comment that it answers, and its pictures. */
export function commentOf(html: string, id: string): { comment: Comment; pictures: Pictures } | undefined {
  const page = html.slice(Math.max(0, html.indexOf('id="embed-container"')));
  const body = insideOf(page, `t1_${id}-post-rtjson-content`);
  const community = communityOf(attribute(from(page, "post-link")?.split(">")[0] ?? "", "href"));
  if (body === undefined || !community) return undefined;
  const counted = countedOf(html).comment;
  const above = counted?.parent_id?.startsWith("t1_") ? insideOf(page, `${counted.parent_id}-post-rtjson-content`) : undefined;
  // One head for each comment, in the page's order: the comment that is answered comes first.
  const heads = page.split('data-testid="embed-header"').slice(1);
  const own = heads[above === undefined ? 0 : 1] ?? "";
  const person = (head: string | undefined) => personIn(from(head ?? "", "user-name")?.split("</a>")[0] ?? "");
  const author = person(own);
  const parent = above === undefined ? undefined : { author: person(heads[0]), body: blocksOf(above, 260) };
  const score = counted?.score ?? (above === undefined ? scoreIn(from(page, "upvote")) : undefined);
  const icon = /<img\s[^>]*>/.exec(from(own, "user-icon")?.split("</a>")[0] ?? "")?.[0];
  const picture = imageOf(body);
  return {
    comment: {
      is: "comment",
      community,
      title: bare(/<shreddit-embed-title\b[^>]*>([\s\S]*?)<\/shreddit-embed-title>/.exec(page)?.[1] ?? "").slice(0, 300),
      ...(author ? { author } : {}),
      body: blocksOf(body),
      ...(parent ? { parent: { ...(parent.author ? { author: parent.author } : {}), body: parent.body } } : {}),
      ...(score !== undefined ? { score } : {}),
      ...(counted?.created_timestamp ? { on: counted.created_timestamp } : {}),
    },
    pictures: { ...(icon ? { icon: firstHost(attribute(icon, "src") ?? "") } : {}), ...(picture ? { picture } : {}) },
  };
}
