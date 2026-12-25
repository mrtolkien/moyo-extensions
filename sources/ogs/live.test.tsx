// On the real site, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
import { expect, open, test } from "nsh/test";
import { host } from "./host.fixture";
import { cardOf, draw } from "./live.fixture";

test("a_players_name_gives_the_newest_games_and_their_moves", async () => {
  const h = host({ player: "" });
  const app = await open("./main.tsx", { width: 400, height: 900, host: h, network: "live" });
  // The founder of the site.
  await app.type("label:Your name on online-go.com", "anoek");
  await app.press("text:Show my games");
  const games = () => [...h.records].filter(([k]) => k.startsWith("games/")).map(([, g]) => g as { opponent: string; size: number; result: string; ended: number; moves?: string });
  await app.waitUntil(() => games().length >= 5 && games().some((g) => g.moves), { timeout: 25_000 });
  for (const g of games()) expect([g.opponent !== "", g.size >= 5, /^(Won|Lost|Draw|No)/.test(g.result), Number.isFinite(g.ended)]).toEqual([true, true, true, true]);
  await app.waitFor("text:Updated just now");
});

test("a_games_link_gives_its_board", async () => {
  const card = await cardOf("https://online-go.com/game/93251400");
  expect([card.title.endsWith("against Leetcat"), card.text]).toEqual([true, "Black won by 36.5 points"]);
  expect(card.facts!.map((f) => f.value)).toEqual(["9×9", "86"]);
  await draw(card, "Move 86, as shared");
});
