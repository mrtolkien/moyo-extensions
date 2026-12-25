// On the real site, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
import { expect, test } from "nsh/test";
import { cardOf, draw, isPicture } from "./live.fixture";

const AMA = "I am Barack Obama, President of the United States -- AMA";

test("a_post_gives_its_words_and_its_counts", async () => {
  const card = await cardOf("https://www.reddit.com/r/IAmA/comments/z1c9z/i_am_barack_obama_president_of_the_united_states/");
  expect([card.title, card.text]).toEqual([AMA, "r/IAmA · u/PresidentObama"]);
  expect(card.props.score as number).toBeGreaterThan(100_000);
  expect(card.props.comments as number).toBeGreaterThan(10_000);
  expect(JSON.stringify(card.props.body)).toContain("Hi, I’m Barack Obama");
  expect(isPicture(card.pictures?.[card.props.icon as number])).toBe(true);
  await draw(card, AMA);
});

test("a_post_with_a_picture_brings_it", async () => {
  const card = await cardOf("https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/");
  expect(card.title).toContain("This is how small a TTS can be");
  expect(isPicture(card.pictures?.[(card.props.picture as { at: number }).at])).toBe(true);
});

test("a_comment_gives_its_words_and_its_post", async () => {
  const card = await cardOf("https://www.reddit.com/r/IAmA/comments/z1c9z/comment/c60o0iw/");
  expect([card.props.is, card.props.community, card.props.title]).toEqual(["comment", "r/IAmA", AMA]);
  expect((card.props.body as unknown[]).length).toBeGreaterThan(0);
});

test("a_share_link_finds_its_post", async () => {
  expect((await cardOf("https://www.reddit.com/r/LocalLLaMA/s/CvHXaMxmNI")).title).toContain("DeepSeek V4.1 Flash");
});

test("a_short_link_finds_its_post", async () => {
  expect((await cardOf("https://redd.it/z1c9z")).title).toBe(AMA);
});
