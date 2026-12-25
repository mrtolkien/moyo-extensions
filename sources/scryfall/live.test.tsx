// On the real site, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
import { expect, test } from "nsh/test";
import { cardOf, draw, isPicture } from "./live.fixture";

test("a_card_gives_its_rules_its_prices_and_its_picture", async () => {
  const card = await cardOf("https://scryfall.com/card/one/196/atraxa-grand-unifier");
  const { name, mana, type, text, pt, printing, prices, legal, versions } = card.props as { name: string; mana: string; type: string; text: string; pt: string; printing: { code: string; rarity: string }; prices: Record<string, string>; legal: Record<string, string>; versions: { sets: unknown[] } };
  expect([name, mana, type, pt]).toEqual(["Atraxa, Grand Unifier", "{3}{G}{W}{U}{B}", "Legendary Creature — Phyrexian Angel", "7/7"]);
  expect(text).toContain("Flying, vigilance, deathtouch, lifelink");
  expect([printing.code, printing.rarity]).toEqual(["one", "mythic"]);
  expect([/^\d+\.\d\d$/.test(prices.usd!), /^\d+\.\d\d$/.test(prices.eur!)]).toEqual([true, true]);
  expect(legal.commander).toBe("legal");
  expect(versions.sets.length).toBeGreaterThan(0);
  expect(isPicture(card.picture)).toBe(true);
  await draw(card, name);
});
