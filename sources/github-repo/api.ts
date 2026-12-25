// What GitHub gives of a repository, from the address of its page (`https://github.com/<owner>/<name>`): its counts, its
// license, its latest release, its language, its logo and its banner. The writer's device asks GitHub, with no account, as they
// write: a reader's device asks nothing.
//
// The page itself is read first: it carries its values as JSON, and its sidebar asks for the release and the languages the same
// way. GitHub's API is documented and the page is not, but the API answers only 60 requests an hour to one address with no
// account, which a home shares: on 2026-12-25 it refused the first card that this extension tried. So the API is asked only for
// what the page did not give.
import { Image, OffscreenCanvas } from "nsh";
import type { Repo } from "./repo";

const API = "https://api.github.com";

/** The repository that an address names, or none for another page of GitHub's. */
export function repoOfAddress(url: string): { owner: string; name: string } | undefined {
  const m = /^https:\/\/github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100})\/?(?:[?#]|$)/.exec(url);
  const name = m?.[2]!.replace(/\.git$/, "");
  return m && name ? { owner: m[1]!, name } : undefined;
}

/** What GitHub's API answers for a repository: the fields that the card reads. */
export type Answer = {
  name: string;
  description?: string | null;
  stargazers_count: number;
  license?: { spdx_id?: string | null } | null;
  /** The language of most of its code. The page answers it apart. */
  language?: string | null;
  archived?: boolean;
  owner: { login: string; type?: string; avatar_url?: string };
};

export type Release = { tag_name?: string; published_at?: string | null };

/** The card of what GitHub answered. */
export function repoOf(answer: Answer, release: Release | undefined, language: string | null | undefined): Repo {
  const spdx = answer.license?.spdx_id;
  // GitHub draws `:atom:` as a picture, and a card has none of its names: the words stay without it.
  const about = answer.description?.replace(/(^|\s):[a-z0-9_+-]+:(?=\s|$)/g, "$1").replace(/\s+/g, " ").trim();
  return {
    owner: answer.owner.login,
    name: answer.name,
    ...(about ? { about: about.slice(0, 350) } : {}),
    stars: answer.stargazers_count,
    ...(answer.license ? { license: spdx && spdx !== "NOASSERTION" ? spdx : "custom" } : {}),
    ...(release?.tag_name && release.published_at ? { release: { tag: release.tag_name.slice(0, 60), on: release.published_at.slice(0, 10) } } : {}),
    ...(language ? { language } : {}),
    ...(answer.archived ? { archived: true } : {}),
    ...(answer.owner.type === "User" ? { person: true } : {}),
  };
}

/** The values of a repository in the JSON that its page carries. */
type About = {
  description?: string | null;
  stargazerCount?: number;
  repo?: { name?: string; ownerLogin?: string; ownerAvatar?: string; isOrgOwned?: boolean; isArchived?: boolean; license?: { spdxId?: string | null } | null };
};

/** What GitHub's API would answer, read from the repository's page, or none for a page that no longer has these values. */
export function answerOfPage(html: string): Answer | undefined {
  for (const [, json] of html.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    if (!json!.includes('"sidebarAbout"')) continue;
    try {
      const payload = (JSON.parse(json!) as { payload?: { sidebarAbout?: About; codeViewLayoutRoute?: { repo?: About["repo"] } } }).payload;
      const about = payload?.sidebarAbout;
      const repo = { ...payload?.codeViewLayoutRoute?.repo, ...about?.repo };
      if (!repo.name || !repo.ownerLogin || typeof about?.stargazerCount !== "number") return undefined;
      return {
        name: repo.name,
        description: about.description,
        stargazers_count: about.stargazerCount,
        license: repo.license ? { spdx_id: repo.license.spdxId } : null,
        archived: repo.isArchived,
        owner: { login: repo.ownerLogin, type: repo.isOrgOwned === false ? "User" : "Organization", avatar_url: repo.ownerAvatar },
      };
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** What the page's sidebar answers for the latest release: none when the repository has no release. */
export type SidebarRelease = { latestRelease?: { path?: string; publishedAt?: string }; releasesPath?: string };

/** The latest release, as the API would answer it: its tag is the end of its path. */
export function releaseOfSidebar(sidebar: SidebarRelease): Release {
  const tag = /\/releases\/tag\/(.+)$/.exec(sidebar.latestRelease?.path ?? "")?.[1];
  return tag ? { tag_name: decodeURIComponent(tag), published_at: sidebar.latestRelease!.publishedAt } : {};
}

/** The words of an attribute of a tag, with its `&amp;` undone. */
const attribute = (tag: string, name: string): string => (new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? "").replaceAll("&amp;", "&");

/** The banner that the owner chose for the repository. Any other page names a picture that GitHub draws from its counts. */
export const bannerOfPage = (html: string): string | undefined => /property="og:image" content="(https:\/\/repository-images\.githubusercontent\.com\/[^"]+)"/.exec(html)?.[1];

/** How much of the README is looked at, in letters of its HTML: about its first 100 lines. */
const README_TOP = 15_000;

/**
 * The project's logo in its README, whose HTML is in the page: the first image near its top that calls itself a logo or a banner, in
 * its file's name or its description, or that is described by the repository's name alone. A README's first image alone is often a
 * badge, a sponsor or a screenshot: of 25 known repositories read on 2026-12-25, uv's was a chart and Zed's a screenshot.
 */
export function logoOfPage(html: string, name: string): string | undefined {
  const start = html.indexOf('<article class="markdown-body');
  if (start < 0) return undefined;
  const top = html.slice(start, start + README_TOP).split("</article>")[0]!;
  for (const [tag] of top.matchAll(/<img\s[^>]*>/g)) {
    const src = attribute(tag, "src");
    const alt = attribute(tag, "alt").trim();
    // GitHub hands on another site's image from an address of its own, and keeps the first one beside it.
    const from = attribute(tag, "data-canonical-src") || src;
    if (/shields\.io|badge|sponsor|screenshot/i.test(`${from} ${alt}`)) continue;
    const file = from.split(/[?#]/)[0]!.split("/").at(-1)!;
    if (/logo|banner|splash|wordmark/i.test(`${file} ${alt}`) || alt.toLowerCase() === name.toLowerCase()) return new URL(src, "https://github.com").href;
  }
  return undefined;
}

/** The bytes of `buffer` as base64. */
export function base64Of(buffer: ArrayBuffer): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = new Uint8Array(buffer);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += alphabet[(n >> 18) & 63]! + alphabet[(n >> 12) & 63]! + (i + 1 < bytes.length ? alphabet[(n >> 6) & 63]! : "=") + (i + 2 < bytes.length ? alphabet[n & 63]! : "=");
  }
  return out;
}

/** The most bytes of a card's picture, which travels as a file of the message. */
const MOST_PICTURE = 200 * 1024;

/** When the card goes without what did not come, in milliseconds: Moyo stops the hidden run after 10 seconds. */
const PATIENCE = 7000;

/**
 * The part of it that github.com has, before the API is asked instead: after a burst of requests from one address, github.com opens
 * no connection for a while, and says nothing (seen on 2026-12-25). The API is another host.
 */
const PAGE_PATIENCE = 4000;

/** What `ask` gives, or none when it fails or takes longer than `ms`, whatever it waits for: the card goes without it. */
function orNone<T>(ask: Promise<T | undefined>, ms: number): Promise<T | undefined> {
  return new Promise((done) => {
    const late = setTimeout(() => done(undefined), ms);
    ask.catch(() => undefined).then((got) => {
      clearTimeout(late);
      done(got);
    });
  });
}

/**
 * The shapes of a README's image, its width over its height: up to the first a logo, then up to the second a banner. A wider one is a
 * name in large letters, which the banner's place would cut: it is left out.
 */
const LOGO_SHAPE = 1.6;
const BANNER_SHAPE = 2.4;

/** The card of the repository at `url`, and its pictures: its logo or its owner's picture, then its banner. None when GitHub knows no such public repository. */
export async function fetchRepo(url: string): Promise<{ repo: Repo; pictures: string[] } | undefined> {
  const at = repoOfAddress(url);
  if (!at) return undefined;
  const signal = AbortSignal.timeout(PATIENCE);
  const end = Date.now() + PATIENCE;
  const left = () => Math.max(0, end - Date.now());
  const path = `${at.owner}/${at.name}`;
  const ask = async <T>(address: string, accept: string): Promise<T | undefined> => {
    const answer = await fetch(address, { headers: { Accept: accept }, signal });
    return answer.ok ? ((await answer.json()) as T) : undefined;
  };
  const sidebar = <T>(part: string) => orNone(ask<T>(`https://github.com/${path}/_sidebar/${part}`, "application/json"), PAGE_PATIENCE);
  const api = <T>(part: string) => orNone(ask<T>(`${API}/repos/${path}${part}`, "application/vnd.github+json"), left());
  const page = orNone(fetch(`https://github.com/${path}`, { signal }).then(async (p) => (p.ok ? await p.text() : undefined)), PAGE_PATIENCE);
  const facts = Promise.all([
    sidebar<SidebarRelease>("releases").then((s) => (s?.releasesPath ? releaseOfSidebar(s) : api<Release>("/releases/latest"))),
    sidebar<{ languages?: { name: string }[] }>("languages").then((s) => s?.languages?.[0]?.name),
  ]);
  const html = await page;
  const answer = (html && answerOfPage(html)) || (await api<Answer>(""));
  if (!answer) return undefined;
  const get = (address: string | undefined) => (address ? orNone(pictureOf(address, signal), left()) : undefined);
  const avatar = answer.owner.avatar_url;
  const [owner, chosen, readme] = await Promise.all([
    get(avatar && `${avatar}${avatar.includes("?") ? "&" : "?"}s=192`),
    get(html && bannerOfPage(html)),
    get(html && logoOfPage(html, answer.name)),
  ]);
  const [release, language] = await facts;
  const shape = readme ? readme.width / readme.height : 0;
  // An organization's picture is its logo already, and is made to be seen on any ground; a person's is a portrait.
  const logo = shape <= LOGO_SHAPE && answer.owner.type === "User" ? readme : undefined;
  const banner = chosen ?? (shape > LOGO_SHAPE && shape <= BANNER_SHAPE ? readme : undefined);
  const first = logo ?? owner;
  const pictures = [first, banner].flatMap((p) => (p ? [p.src] : []));
  return { repo: { ...repoOf(answer, release, language ?? answer.language), ...(logo ? { logo: true } : {}), ...(banner ? { banner: first ? 1 : 0 } : {}) }, pictures };
}

type Picture = { src: string; width: number; height: number };

/** The widths that a picture is drawn at, in pixels, until it holds `MOST_PICTURE`. */
const WIDTHS = [960, 640, 400];

/**
 * The image at `address` as a picture that a card takes: an SVG or a large image is drawn again as a PNG, on white, since a README's
 * image is made for GitHub's light page. Where the platform draws no canvas, a small image goes as it is, and any other is left out.
 */
async function pictureOf(address: string, signal: AbortSignal): Promise<Picture | undefined> {
  const answer = await fetch(address, { signal });
  const type = answer.headers.get("content-type")?.split(";")[0] ?? "";
  if (!answer.ok || !/^image\/(png|jpeg|webp|svg\+xml)$/.test(type)) return undefined;
  const bytes = await answer.arrayBuffer();
  const src = `data:${type};base64,${base64Of(bytes)}`;
  const { width, height } = await Image.getSize(src).catch(() => ({ width: 0, height: 0 }));
  const fits = bytes.byteLength <= MOST_PICTURE && type !== "image/svg+xml";
  // One that cannot be measured goes as it is: it is no logo or banner of a README then, whose shape must be known.
  if (fits && (type === "image/jpeg" || width === 0)) return { src, width, height };
  if (width === 0) return undefined;
  try {
    for (const most of WIDTHS) {
      const by = Math.min(most / Math.max(width, height), type === "image/svg+xml" ? Infinity : 1);
      const canvas = new OffscreenCanvas(Math.round(width * by), Math.round(height * by));
      const to = canvas.getContext("2d");
      to.fillStyle = "#ffffff";
      to.fillRect(0, 0, canvas.width, canvas.height);
      to.drawImage(src, 0, 0, canvas.width, canvas.height);
      const drawn = await (await canvas.convertToBlob({ scale: 1 })).arrayBuffer();
      if (drawn.byteLength <= MOST_PICTURE) return { src: `data:image/png;base64,${base64Of(drawn)}`, width, height };
    }
  } catch {}
  return fits ? { src, width, height } : undefined;
}
