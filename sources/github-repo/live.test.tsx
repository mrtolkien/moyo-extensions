// On the real site, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
import { expect, test } from "nsh/test";
import { cardOf, draw, isPicture } from "./live.fixture";

test("a_repository_gives_its_stars_its_license_and_its_release", async () => {
  const card = await cardOf("https://github.com/astral-sh/uv");
  expect(card.title).toBe("astral-sh/uv");
  const { about, stars, license, language, release } = card.props as { about: string; stars: number; license: string; language: string; release: { tag: string; on: string } };
  expect(about).toContain("Python package");
  expect(stars).toBeGreaterThan(50_000);
  expect([license, language]).toEqual(["Apache-2.0", "Rust"]);
  expect([/^\d+\.\d+\.\d+$/.test(release.tag), /^\d{4}-\d\d-\d\d$/.test(release.on)]).toEqual([true, true]);
  expect(isPicture(card.pictures?.[0])).toBe(true);
  await draw(card, about);
});
