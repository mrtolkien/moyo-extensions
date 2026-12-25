// On the real site, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
import { expect, test } from "nsh/test";
import { cardOf, draw } from "./live.fixture";

test("a_short_link_gives_its_place", async () => {
  const card = await cardOf("https://maps.app.goo.gl/AJjKakVpsXSaLYis8");
  expect(card.title).toBe("Ramen Maji");
  expect(card.props.address as string).toContain("Musashino, Tokyo");
  await draw(card, "Ramen Maji");
});
