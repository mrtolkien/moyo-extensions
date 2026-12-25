// On the real site, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
import { expect, test } from "nsh/test";
import { cardOf, draw, isPicture } from "./live.fixture";

/** A draft that 17Lands lists itself, in its public page of trophy decks. */
const DRAFT = "d8915f80774c4708bd76e6b94490b141";
const SET = "expansion=TRK&format=PremierDraft";

test("a_card_gives_its_win_rate_and_its_picture", async () => {
  const card = await cardOf(`https://www.17lands.com/card_data/details?card_id=106593&${SET}`);
  expect([card.title, card.props.mana]).toEqual(["Excalbian Gamemaster", "{5}{W}"]);
  const rate = (card.props.ranks as { all: { gih: number } }).all.gih;
  expect(rate > 0.3 && rate < 0.8).toBe(true);
  expect(isPicture(card.pictures?.[0])).toBe(true);
  await draw(card, `${(rate * 100).toFixed(1)}%`);
});

test("the_deck_colors_give_their_win_rates", async () => {
  const card = await cardOf(`https://www.17lands.com/deck_color_data?${SET}`);
  expect(card.title).toBe("TRK deck colors");
  expect((card.props.ranks as { all: { rows: unknown[] } }).all.rows.length).toBeGreaterThan(9);
  await draw(card);
});

test("a_pick_gives_its_pack_and_the_card_taken", async () => {
  const card = await cardOf(`https://www.17lands.com/draft/${DRAFT}/2/3`);
  expect(card.title).toBe("TRK draft: pack 2, pick 3");
  const { seen, took, before } = card.props as { seen: { n: string }[]; took: number[]; before: { n: string }[] };
  expect([seen.length > 5, took.length, before.length > 10]).toEqual([true, 1, true]);
  expect(isPicture(card.pictures?.[0])).toBe(true);
  await draw(card);
});

test("a_deck_gives_its_result_and_its_cards", async () => {
  const card = await cardOf(`https://www.17lands.com/deck/${DRAFT}/0`);
  expect(card.title).toBe("TRK Premier Draft: 7–2");
  const cards = card.props.cards as { count: number }[];
  expect(cards.reduce((sum, c) => sum + c.count, 0)).toBeGreaterThan(39);
  expect(isPicture(card.pictures?.[0])).toBe(true);
  await draw(card);
});
