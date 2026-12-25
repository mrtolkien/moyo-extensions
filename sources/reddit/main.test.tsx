// Reddit's cards of a link, on a stand-in host and a stand-in network: what an address names, what is read from Reddit's page for
// other sites, a post in its writer's own language, and each card with every value and with the fewest.
import { expect, open, test } from "nsh/test";
import { blocksOf, commentOf, isCovered, isShare, languageOf, namedBy, pageOf, postOf } from "./page";
import { COMMENT_IMAGE, commentPage, GALLERY, NOTHING, PICTURE, postPage, VIDEO } from "./pages.fixture";
import { agoWords, type Comment, countWords, lengthWords, type Post, type Thread } from "./thread";

const POST: Post = { is: "post", community: "r/LocalLLaMA", author: "Ana_585", title: "This is how small a TTS can be. It's 2.8 kB", body: [], score: 2426, comments: 1192, on: 1797784276057 };

test("an_address_names_a_post_or_a_comment_or_nothing", () => {
  const named = { post: "1ypiq8v", place: "r/LocalLLaMA" };
  expect(namedBy("https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/this_is/?utm_source=share")).toEqual(named);
  expect(namedBy("https://old.reddit.com/r/LocalLLaMA/comments/1ypiq8v")).toEqual(named);
  expect(namedBy("https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/comment/19uezy/?context=3")).toEqual({ ...named, comment: "19uezy" });
  expect(namedBy("https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/repas_de_no%C3%ABl/19uezy/")).toEqual({ ...named, comment: "19uezy" });
  expect(namedBy("https://www.reddit.com/user/spez/comments/1xiupm0/about/")).toEqual({ post: "1xiupm0", place: "user/spez" });
  expect(namedBy("https://reddit.com/comments/1ypiq8v")).toEqual({ post: "1ypiq8v" });
  expect(namedBy("https://redd.it/1ypiq8v")).toEqual({ post: "1ypiq8v" });
  expect(namedBy("https://www.reddit.com/r/LocalLLaMA/")).toBe(undefined);
  expect(namedBy("https://www.reddit.com.evil.example/r/a/comments/1ypiq8v/")).toBe(undefined);
  expect([isShare("https://www.reddit.com/r/LocalLLaMA/s/CvHXaMxmNI"), isShare("https://www.reddit.com/r/s/comments/1ypiq8v/")]).toEqual([true, false]);
});

test("a_page_is_asked_under_its_own_place_and_language", () => {
  expect(pageOf({ post: "1yp", place: "r/pics" })).toBe("https://embed.reddit.com/r/pics/comments/1yp/");
  expect(pageOf({ post: "1yp" }, "fr")).toBe("https://embed.reddit.com/r/reddit.com/comments/1yp/?locale=fr");
  expect(pageOf({ post: "1yp", comment: "19u", place: "r/pics" })).toBe("https://embed.reddit.com/r/pics/comments/1yp/comment/19u/?context=1&depth=1&showtitle=true");
});

test("a_post_is_read_whatever_the_words_around_it", () => {
  const read = postOf(postPage({ media: PICTURE }))!;
  expect(read.post).toEqual(POST);
  expect(read.pictures.picture!.map((a) => /width=(\d+)/.exec(a)![1])).toEqual(["1080", "640", "320"]);
  expect(read.pictures.icon).toBe("https://styles.redditmedia.com/t5_81eyvm/icon.png?width=64&s=8");
  const french = postOf(postPage({ head: '<span> Publié par </span> <a href="https://www.reddit.com/user/Ana_585/">Ana_585</a>', foot: "Afficher 1\u202f192 commentaires" }))!;
  expect([french.post.author, french.post.comments]).toEqual(["Ana_585", 1192]);
  expect(postOf(NOTHING)).toBe(undefined);
  expect(postOf(postPage({ head: "<span>Posted by [deleted]</span>" }))!.post.author).toBe(undefined);
});

test("a_post_says_its_site_its_video_its_gallery_and_its_age_limit", () => {
  const out = postOf(postPage({ data: { url: "https://www.tomshardware.com/tech" } }))!.post;
  expect(out.site).toBe("tomshardware.com");
  const tube = postOf(postPage({ data: { url: "https://youtu.be/h6H" }, media: PICTURE }))!;
  expect([tube.post.site, tube.pictures.video]).toEqual(["youtube.com", 0]);
  const video = postOf(postPage({ data: { url: "https://v.redd.it/map" }, media: VIDEO }))!;
  expect([video.post.site, video.pictures.video, video.pictures.picture]).toEqual([undefined, 44, ["https://external-preview.redd.it/first.png?format=pjpg&s=9"]]);
  expect(postOf(postPage({ media: GALLERY }))!.pictures.of).toBe(3);
  expect(postOf(postPage({ data: { nsfw: true } }))!.post.adult).toBe(true);
  expect(postOf(postPage({ link: "https://www.reddit.com/r/u_spez/comments/1xi/about/" }))!.post).toEqual({ ...POST, community: "u/spez", author: "spez" });
});

test("a_comment_is_read_with_the_one_that_it_answers", () => {
  const alone = commentOf(commentPage("<blockquote> <p> A new tutorial </p> </blockquote><p> Oh great. </p>"), "own")!.comment;
  expect(alone).toEqual({ is: "comment", community: "r/programming", title: "Git 2.98.0 released", author: "ana", body: [{ is: "quote", text: "A new tutorial" }, { is: "text", text: "Oh great." }], score: 277, on: 1797918640186 });
  const reply = commentOf(commentPage("<p>No.</p>", "<p>Is it?</p>"), "own")!.comment;
  // The page's own count of votes is the other comment's.
  expect([reply.author, reply.score, reply.parent]).toEqual(["ana", -11, { author: "ben", body: [{ is: "text", text: "Is it?" }] }]);
  expect(commentOf(commentPage("<p>No.</p>"), "gone")).toBe(undefined);
  expect(commentOf(NOTHING, "own")).toBe(undefined);
});

test("a_comments_image_comes_from_the_host_that_the_manifest_names", () => {
  const read = commentOf(commentPage(`<p>Look</p>${COMMENT_IMAGE}`), "own")!;
  expect(read.comment.body).toEqual([{ is: "text", text: "Look" }]);
  expect(read.pictures.picture).toEqual(["https://preview.redd.it/qr-v0-80r.png?width=640&crop=smart&s=640", "https://preview.redd.it/qr-v0-80r.png?width=320&crop=smart&s=320"]);
});

test("a_text_keeps_its_lists_code_and_titles_and_hides_its_spoilers", () => {
  expect(blocksOf("<h2>Steps</h2><ol><li><p>One</p></li><li><p>Two &amp; <b>three</b></p></li></ol><ul><li>Dot</li></ul><pre><code>a  b\n  c</code></pre><p>He <span class=\"md-spoiler-text\">dies <span>there</span></span>!</p>")).toEqual([
    { is: "title", text: "Steps" },
    { is: "item", text: "1. One" },
    { is: "item", text: "2. Two & three" },
    { is: "item", text: "• Dot" },
    { is: "code", text: "a  b\n  c" },
    { is: "text", text: "He [spoiler]!" },
  ]);
  const long = blocksOf(`<p>${"word ".repeat(400)}</p><p>After</p>`);
  expect([long.length, long[0]!.text.length <= 701, long[0]!.text.endsWith("…")]).toEqual([1, true, true]);
});

test("the_words_of_a_title_say_its_language", () => {
  expect(languageOf("vos pires embrouilles au repas de noël")).toBe("fr");
  expect(languageOf("estamos prontinhos pro natal")).toBe("pt-BR");
  expect(languageOf("ich habe das nicht gewusst")).toBe("de");
  expect(languageOf("これは何ですか")).toBe("ja");
  expect(languageOf("xyzzy")).toBe(undefined);
});

test("counts_ages_and_lengths_are_short_words", () => {
  expect([0, 999, 2426, 99_950, 216_186, 1_100_000, -11, -1200].map(countWords)).toEqual(["0", "999", "2.4k", "100k", "216k", "1.1m", "-11", "-1.2k"]);
  const day = 86_400_000;
  expect([0, 5 * 60_000, 3 * 3_600_000, 4 * day, 45 * day, 364 * day, 366 * day, 5231 * day].map((ago) => agoWords(1e13 - ago, 1e13))).toEqual(["now", "5m", "3h", "4d", "1mo", "11mo", "1y", "14y"]);
  expect([44, 725, 3723].map(lengthWords)).toEqual(["0:44", "12:05", "1:02:03"]);
});

/** The hidden run of a link: what it gives is kept in `linked`. */
function linkRun(url: string, preview?: { title: string; description: string }) {
  const linked: { card: Record<string, unknown> | null }[] = [];
  const host = {
    params: { view: "@link", link: { url, ...(preview ? { preview } : {}) } },
    handlers: { "ext.linked": (data: unknown) => (linked.push(JSON.parse(String(data))), "null"), "ext.call": "null", "ext.chat": "null", "ext.done": "null", "ext.keys": "null" },
  };
  return { linked, host };
}

const IMAGES = {
  "GET https://styles.redditmedia.com/*": () => ({ status: 200, headers: { "content-type": "image/png" }, body: "icon" }),
  "GET https://preview.redd.it/*": () => ({ status: 200, headers: { "content-type": "image/webp" }, body: "picture" }),
};

async function cardOf(url: string, network: Record<string, unknown>, preview?: { title: string; description: string }) {
  const run = linkRun(url, preview);
  const app = await open("./main.tsx", { width: 400, height: 400, host: run.host, network: network as never });
  await app.waitUntil(() => run.linked.length === 1);
  return { card: run.linked[0]!.card, asked: app.requests().map((r) => r.url) };
}

test("a_link_gives_its_card_with_its_picture_first", async () => {
  const { card, asked } = await cardOf("https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/x/", { ...IMAGES, "GET https://embed.reddit.com/r/LocalLLaMA/comments/1ypiq8v/": () => ({ status: 200, body: postPage({ media: PICTURE }) }) });
  expect([card!.title, card!.text]).toEqual([POST.title, "r/LocalLLaMA · u/Ana_585"]);
  expect((card!.facts as { value: string }[]).map((f) => f.value)).toEqual(["2.4k", "1.2k"]);
  const pictures = card!.pictures as string[];
  expect([pictures.length, pictures[0]!.startsWith("data:image/webp"), (card!.props as Post).picture!.at, (card!.props as Post).icon]).toEqual([2, true, 0, 1]);
  expect(asked.filter((a) => a.includes("embed.reddit.com")).length).toBe(1);
});

test("a_share_link_and_a_short_link_find_their_post", async () => {
  const page = () => ({ status: 200, body: postPage() });
  const share = await cardOf("https://www.reddit.com/r/LocalLLaMA/s/CvHXaMxmNI", {
    ...IMAGES,
    "GET https://www.reddit.com/r/LocalLLaMA/s/CvHXaMxmNI": () => ({ status: 301, headers: { location: "https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/this/?share_id=1" }, body: "" }),
    "GET https://embed.reddit.com/r/LocalLLaMA/comments/1ypiq8v/": page,
  });
  expect(share.card!.title).toBe(POST.title);
  const short = await cardOf("https://redd.it/1ypiq8v", { ...IMAGES, "GET https://embed.reddit.com/r/reddit.com/comments/1ypiq8v/": page, "GET https://embed.reddit.com/r/LocalLLaMA/comments/1ypiq8v/": page });
  // The first page has another community's icon, so the post is asked again under its own.
  expect([short.card!.title, short.asked.filter((a) => a.includes("embed.reddit.com")).length]).toEqual([POST.title, 2]);
});

const FRENCH = "https://www.reddit.com/r/AskFrance/comments/1ypiq8v/vos_pires_embrouilles_au_repas_de_no%C3%ABl/";
const translated = postPage({ link: FRENCH, title: "Your worst arguments?", body: "<p>Any stories?</p>", data: { translation_state: true } });

test("a_translated_post_is_asked_again_in_its_own_language", async () => {
  const { card } = await cardOf(FRENCH, {
    ...IMAGES,
    "GET https://embed.reddit.com/r/AskFrance/comments/1ypiq8v/": () => ({ status: 200, body: translated }),
    "GET https://embed.reddit.com/r/AskFrance/comments/1ypiq8v/?locale=fr": () => ({ status: 200, body: postPage({ link: FRENCH, title: "Vos pires embrouilles ?", body: "<p>Des anecdotes ?</p>" }) }),
  });
  expect([card!.title, (card!.props as Post).body]).toEqual(["Vos pires embrouilles ?", [{ is: "text", text: "Des anecdotes ?" }]]);
});

test("a_post_of_an_unknown_language_keeps_its_own_title_and_no_translated_text", async () => {
  const link = "https://www.reddit.com/r/AskFrance/comments/1ypiq8v/xyzzy/";
  const { card } = await cardOf(link, {
    ...IMAGES,
    "GET https://embed.reddit.com/*": () => ({ status: 200, body: translated.replaceAll(FRENCH, link) }),
    "GET https://www.reddit.com/oembed*": () => ({ status: 200, body: { title: "Xyzzy !" } }),
  });
  expect([card!.title, (card!.props as Post).body]).toEqual(["Xyzzy !", []]);
});

test("an_adult_post_carries_no_picture", async () => {
  const { card, asked } = await cardOf("https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/", { ...IMAGES, "GET https://embed.reddit.com/*": () => ({ status: 200, body: postPage({ media: PICTURE, data: { nsfw: true } }) }) });
  expect(["pictures" in card!, (card!.props as Post).adult, asked.some((a) => a.includes("redd.it/"))]).toEqual([false, true, false]);
});

test("a_post_that_reddit_covers_carries_neither_its_picture_nor_its_text", async () => {
  expect([isCovered("Posted by [Deleted Account] - 2,473 votes and 59 comments"), isCovered("Posted by Ana_585 - 6,143 votes and 166 comments"), isCovered("Explore this post and more from the pics community"), isCovered(undefined)]).toEqual([true, true, false, false]);
  const url = "https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/";
  const network = (page: string) => ({ ...IMAGES, "GET https://embed.reddit.com/*": () => ({ status: 200, body: page }) });
  const preview = { title: "x", description: "Posted by Ana_585 - 1 vote and 0 comments" };
  const { card, asked } = await cardOf(url, network(postPage({ media: PICTURE, body: "<p>He dies.</p>" })), preview);
  const post = card!.props as Post;
  expect([post.covered, post.body, post.picture, asked.some((a) => a.includes("preview.redd.it"))]).toEqual([true, [], undefined, false]);
  // A plain link has nothing to cover, and says nothing of it.
  expect(((await cardOf(url, network(postPage()), preview)).card!.props as Post).covered).toBe(undefined);
});

test("a_comment_says_who_wrote_what_and_where", async () => {
  const { card } = await cardOf("https://www.reddit.com/r/programming/comments/1yqjtlk/comment/own/", { "GET https://embed.reddit.com/*": () => ({ status: 200, body: commentPage("<p>No.</p>", "<p>Is it?</p>") }) });
  expect([card!.title, card!.text, (card!.facts as { value: string }[]).map((f) => f.value)]).toEqual(["No.", "u/ana on “Git 2.98.0 released” · r/programming", ["-11"]]);
});

test("a_post_that_nobody_may_see_gives_no_card", async () => {
  const url = "https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/";
  expect((await cardOf(url, { "GET https://embed.reddit.com/*": () => ({ status: 200, body: NOTHING }) })).card).toBe(null);
  expect((await cardOf(url, { "GET https://embed.reddit.com/*": () => ({ status: 403, body: "blocked" }) })).card).toBe(null);
  expect((await cardOf(url, {})).card).toBe(null);
});

test("pictures_that_never_come_do_not_lose_the_card", async () => {
  const run = linkRun("https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/");
  // A lost connection answers nothing, not even an error: Moyo stops the run after 10 seconds.
  const never = () => ({ delay: 60_000, body: "" });
  const network = { "GET https://preview.redd.it/*": never, "GET https://styles.redditmedia.com/*": never, "GET https://embed.reddit.com/*": () => ({ status: 200, body: postPage({ media: PICTURE }) }) };
  const app = await open("./main.tsx", { width: 400, height: 400, clock: {}, host: run.host, network });
  await app.clock!.runFor(8500);
  await app.waitUntil(() => run.linked.length === 1);
  expect([run.linked[0]!.card!.title, "pictures" in run.linked[0]!.card!]).toEqual([POST.title, false]);
});

/** A component's host, which keeps the heights that it asks for. */
const host = (props: Thread, heights: number[] = []) => ({
  handlers: {
    "ext.size": (data: unknown) => (heights.push((JSON.parse(String(data)) as { height: number }).height), "null"),
    "ext.call": "null",
    "ext.chat": "null",
    "ext.done": "null",
    "ext.keys": "null",
  },
  params: { props, look: { settings: {}, touch: false, component: true } },
});

const LONG = "Many words that go on for longer than a card can show them. ".repeat(12).trim();
const FULL: Post = { ...POST, title: LONG.slice(0, 300), body: [{ is: "text", text: LONG }], adult: true, site: "tomshardware.com" };
const REPLY: Comment = { is: "comment", community: "r/programming", title: "Git 2.98.0 released", author: "ana", body: [{ is: "text", text: LONG }, { is: "item", text: "• One" }, { is: "code", text: "git push" }], parent: { author: "ben", body: [{ is: "text", text: "Is it?" }] }, score: -11, on: 1797918640186 };
const BARE: Comment = { is: "comment", community: "r/pics", title: "A cat", body: [] };

for (const [name, thread, words] of [
  ["post", POST, ["2.4k", "1.2k", POST.title]],
  ["full_post", FULL, ["tomshardware.com", "18+"]],
  ["covered_post", { ...POST, covered: true }, ["May be a spoiler"]],
  ["reply", REPLY, ["-11", "Is it?", "r/programming · Git 2.98.0 released"]],
  ["bare_comment", BARE, ["r/pics · A cat"]],
] as const) {
  for (const width of [636, 376]) {
    test(`the_${name}_draws_${width}_wide_and_fits_a_card`, async () => {
      const heights: number[] = [];
      const app = await open("./card.tsx", { width, height: 480, host: host(thread, heights), network: {} });
      for (const word of words) await app.waitFor(`text:${word}`);
      await app.waitUntil(() => heights.length > 0);
      expect(heights.at(-1)! >= 60 && heights.at(-1)! <= 480).toBe(true);
    });
  }
}
