// GitHub Repo's card of a link, on a stand-in host and a stand-in network: what is read from an address, from the repository's
// page and from GitHub's API, the words of the card, and each design with every value and with the fewest.
import { expect, open, test } from "nsh/test";
import { answerOfPage, bannerOfPage, logoOfPage, releaseOfSidebar, repoOf, repoOfAddress } from "./api";
import { countWords, languageColour, type Repo } from "./repo";

/** uv's page on 2026-12-25, cut to the values that the card reads. */
const PAGE = `<meta property="og:image" content="https://opengraph.githubassets.com/08dc/astral-sh/uv" />
<script type="application/json" data-target="other">{"locale":"en"}</script>
<script type="application/json" data-target="react-app.embeddedData">{"payload":{"codeViewLayoutRoute":{"repo":{"name":"uv","ownerLogin":"astral-sh","isOrgOwned":true,"ownerAvatar":"https://avatars.githubusercontent.com/u/115962839?v=4"}},"sidebarAbout":{"description":"An extremely fast Python package and project manager, written in Rust.","stargazerCount":93784,"repo":{"isArchived":false,"license":{"spdxId":"Apache-2.0","name":"Apache License 2.0"}}}}}</script>`;

const UV: Repo = {
  owner: "astral-sh",
  name: "uv",
  about: "An extremely fast Python package and project manager, written in Rust.",
  stars: 93784,
  license: "Apache-2.0",
  release: { tag: "0.14.0", on: "2026-12-17" },
  language: "Rust",
};
/** A repository with nothing but its name: no words, no license, no release, no code. */
const BARE: Repo = { owner: "ana", name: "notes", stars: 0, person: true };

/** A component's host, which keeps the heights that it asks for. */
const host = (props: Repo, heights: number[] = []) => ({
  handlers: {
    "ext.size": (data: unknown) => (heights.push((JSON.parse(String(data)) as { height: number }).height), "null"),
    "ext.call": "null",
    "ext.chat": "null",
    "ext.done": "null",
    "ext.keys": "null",
  },
  params: { props, look: { settings: {}, touch: false, component: true } },
});

test("an_address_names_a_repository_or_none", () => {
  expect(repoOfAddress("https://github.com/astral-sh/uv")).toEqual({ owner: "astral-sh", name: "uv" });
  expect(repoOfAddress("https://github.com/astral-sh/uv/")).toEqual({ owner: "astral-sh", name: "uv" });
  expect(repoOfAddress("https://github.com/astral-sh/uv.git?tab=readme")).toEqual({ owner: "astral-sh", name: "uv" });
  expect(repoOfAddress("https://github.com/astral-sh")).toBe(undefined);
  expect(repoOfAddress("https://github.com/astral-sh/uv/issues/1")).toBe(undefined);
});

test("the_page_gives_the_card_with_no_api", () => {
  const release = releaseOfSidebar({ latestRelease: { path: "/astral-sh/uv/releases/tag/0.14.0", publishedAt: "2026-12-17T22:59:47Z" } });
  expect(repoOf(answerOfPage(PAGE)!, release, "Rust")).toEqual(UV);
  expect(answerOfPage("<html>Another page</html>")).toBe(undefined);
  expect(releaseOfSidebar({ releasesPath: "/torvalds/linux/releases" })).toEqual({});
  expect(bannerOfPage(PAGE)).toBe(undefined);
  const chosen = "https://repository-images.githubusercontent.com/130464961/2072";
  expect(bannerOfPage(`<meta property="og:image" content="${chosen}" />`)).toBe(chosen);
});

test("the_api_gives_what_a_license_and_a_description_need", () => {
  const answer = { name: "atom", description: ":atom: The hackable text editor", stargazers_count: 1, owner: { login: "atom", type: "User" } };
  const repo = repoOf({ ...answer, license: { spdx_id: "NOASSERTION" }, archived: true }, undefined, undefined);
  expect(repo).toEqual({ owner: "atom", name: "atom", about: "The hackable text editor", stars: 1, license: "custom", archived: true, person: true });
  expect(repoOf({ ...answer, description: "Use std::map: fast" }, undefined, undefined).about).toBe("Use std::map: fast");
});

test("counts_are_short_words", () => {
  expect([0, 999, 1000, 1234, 93784, 99949, 99950, 251552, 999499, 999500, 1_100_000].map(countWords)).toEqual(["0", "999", "1k", "1.2k", "93.8k", "99.9k", "100k", "252k", "999k", "1m", "1.1m"]);
  expect(languageColour("Rust", true)).toBe("#dea584");
  expect(languageColour("Lua", true) === "#000080").toBe(false);
});

const readme = (images: string) => `<article class="markdown-body entry-content">${images}</article>`;
const badge = '<img src="https://camo.githubusercontent.com/1" alt="license" data-canonical-src="https://img.shields.io/logo.svg?logo=rust">';

test("the_readmes_logo_is_the_first_image_that_says_so", () => {
  // bat's, after a badge; vite's, handed on by GitHub; ollama's, described by its name alone.
  expect(logoOfPage(readme(`${badge}<img src="/sharkdp/bat/raw/master/doc/logo-header.svg" alt="bat - a cat clone with wings">`), "bat")).toBe("https://github.com/sharkdp/bat/raw/master/doc/logo-header.svg");
  expect(logoOfPage(readme('<img src="https://camo.githubusercontent.com/2?a=1&amp;b=2" alt="vite logo" data-canonical-src="https://vite.dev/vite-dark.svg">'), "vite")).toBe("https://camo.githubusercontent.com/2?a=1&b=2");
  expect(logoOfPage(readme('<img src="https://private-user-images.githubusercontent.com/3/x.png?jwt=e" alt="ollama">'), "ollama")).toBe("https://private-user-images.githubusercontent.com/3/x.png?jwt=e");
});

test("a_badge_a_sponsor_a_chart_or_a_late_image_is_no_logo", () => {
  const images = `${badge}<img src="/x/warp-logo.png" alt="Sponsored by Warp"><img src="/x/chart.png" alt="Shows a bar chart"><img src="/x/screenshot.png" alt="Zed screenshot">`;
  expect(logoOfPage(readme(images), "uv")).toBe(undefined);
  expect(logoOfPage(readme(`${"<p>words</p>".repeat(2000)}<img src="/x/logo.png" alt="">`), "uv")).toBe(undefined);
  expect(logoOfPage("<html>No README</html>", "uv")).toBe(undefined);
});

/** The hidden run of a link: what it gives is kept in `linked`. */
function linkRun(url: string) {
  const linked: { card: Record<string, unknown> | null }[] = [];
  const host = {
    params: { view: "@link", link: { url } },
    handlers: { "ext.linked": (data: unknown) => (linked.push(JSON.parse(String(data))), "null"), "ext.call": "null", "ext.chat": "null", "ext.done": "null", "ext.keys": "null" },
  };
  return { linked, host };
}

const AVATAR = { "GET https://avatars.githubusercontent.com/*": () => ({ status: 200, headers: { "content-type": "image/png" }, body: "png" }) };

test("a_link_gives_its_card_from_the_page_and_never_asks_the_api", async () => {
  const run = linkRun("https://github.com/astral-sh/uv");
  const network = {
    ...AVATAR,
    "GET https://github.com/astral-sh/uv": () => ({ status: 200, body: PAGE }),
    "GET https://github.com/astral-sh/uv/_sidebar/releases": () => ({ status: 200, body: { latestRelease: { path: "/astral-sh/uv/releases/tag/0.14.0", publishedAt: "2026-12-17T22:59:47Z" }, releasesPath: "/x" } }),
    "GET https://github.com/astral-sh/uv/_sidebar/languages": () => ({ status: 200, body: { languages: [{ name: "Rust", percentage: 98 }, { name: "Python", percentage: 2 }] } }),
  };
  const app = await open("./main.tsx", { width: 400, height: 400, host: run.host, network });
  await app.waitUntil(() => run.linked.length === 1);
  const card = run.linked[0]!.card!;
  expect([card.title, card.props, String((card.pictures as string[])[0]).startsWith("data:image/png;base64,")]).toEqual(["astral-sh/uv", UV, true]);
  expect(app.requests().some((r) => r.url.includes("api.github.com"))).toBe(false);
});

test("a_picture_and_a_release_that_never_come_do_not_lose_the_card", async () => {
  const run = linkRun("https://github.com/astral-sh/uv");
  // A lost connection answers nothing, not even an error: Moyo stops the run after 10 seconds.
  const never = () => ({ delay: 60_000, body: "" });
  const network = {
    "GET https://avatars.githubusercontent.com/*": never,
    "GET https://github.com/astral-sh/uv": () => ({ status: 200, body: PAGE }),
    "GET https://github.com/astral-sh/uv/_sidebar/releases": never,
    "GET https://github.com/astral-sh/uv/_sidebar/languages": () => ({ status: 200, body: { languages: [{ name: "Rust", percentage: 98 }] } }),
  };
  const app = await open("./main.tsx", { width: 400, height: 400, clock: {}, host: run.host, network });
  await app.clock!.runFor(7500);
  await app.waitUntil(() => run.linked.length === 1);
  const card = run.linked[0]!.card!;
  expect([card.title, "pictures" in card, (card.props as { release?: unknown }).release]).toEqual(["astral-sh/uv", false, undefined]);
});

test("the_api_answers_when_the_page_does_not", async () => {
  const run = linkRun("https://github.com/astral-sh/uv");
  const network = {
    ...AVATAR,
    "GET https://api.github.com/repos/astral-sh/uv": () => ({ status: 200, body: { name: "uv", description: UV.about, stargazers_count: 93784, license: { spdx_id: "Apache-2.0" }, language: "Rust", owner: { login: "astral-sh", type: "Organization" } } }),
    "GET https://api.github.com/repos/astral-sh/uv/releases/latest": () => ({ status: 200, body: { tag_name: "0.14.0", published_at: "2026-12-17T22:59:47Z" } }),
  };
  const app = await open("./main.tsx", { width: 400, height: 400, host: run.host, network });
  await app.waitUntil(() => run.linked.length === 1);
  expect(run.linked[0]!.card!.props).toEqual(UV);
});

test("the_api_answers_in_time_when_github_com_says_nothing", async () => {
  const run = linkRun("https://github.com/astral-sh/uv");
  const network = {
    ...AVATAR,
    "GET https://github.com/*": () => ({ delay: 60_000, body: "" }),
    "GET https://api.github.com/repos/astral-sh/uv": () => ({ status: 200, body: { name: "uv", description: UV.about, stargazers_count: 93784, license: { spdx_id: "Apache-2.0" }, language: "Rust", owner: { login: "astral-sh", type: "Organization" } } }),
    "GET https://api.github.com/repos/astral-sh/uv/releases/latest": () => ({ status: 200, body: { tag_name: "0.14.0", published_at: "2026-12-17T22:59:47Z" } }),
  };
  const app = await open("./main.tsx", { width: 400, height: 400, clock: {}, host: run.host, network });
  await app.clock!.runFor(4500);
  await app.waitUntil(() => run.linked.length === 1);
  expect(run.linked[0]!.card!.props).toEqual(UV);
});

test("a_repository_that_nobody_may_see_gives_no_card", async () => {
  const run = linkRun("https://github.com/ana/secret");
  const app = await open("./main.tsx", { width: 400, height: 400, host: run.host, network: {} });
  await app.waitUntil(() => run.linked.length === 1);
  expect(run.linked[0]!.card).toBe(null);
});

for (const [name, repo, width] of [["wide", UV, 636], ["phone", UV, 376], ["bare", BARE, 376]] as const) {
  test(`the_card_draws_${name}_and_asks_for_its_height`, async () => {
    const heights: number[] = [];
    const app = await open("./card.tsx", { width, height: 480, host: host(repo, heights), network: {} });
    await app.waitFor(repo === UV ? "text:93.8k" : "text:0");
    for (const word of repo === UV ? [...(width < 560 ? ["astral-sh", "uv"] : ["astral-sh/uv"]), "0.14.0", "Apache-2.0", "Rust"] : ["ana", "notes", "No license"]) await app.waitFor(`text:${word}`);
    await app.waitUntil(() => heights.length > 0);
    expect(heights.at(-1)! >= 90 && heights.at(-1)! <= 180).toBe(true);
  });
}
