// On the real site, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
import { expect, open, test } from "nsh/test";
import { host } from "./host.fixture";
import type { Game } from "./kept";
import { cardOf, draw } from "./live.fixture";

test("a_players_name_gives_the_newest_games", async () => {
  const h = host();
  const app = await open("./main.tsx", { width: 400, height: 900, host: h, network: "live" });
  await app.type("label:Your name on Lichess", "thibault");
  await app.press("text:Show my games");
  const games = () => [...h.records].filter(([k]) => k.startsWith("games/")).map(([, g]) => g as Game);
  await app.waitUntil(() => games().length >= 5, { timeout: 25_000 });
  for (const g of games()) expect([g.opponent !== "", /^(Won|Lost|Draw)/.test(g.result), g.clock !== "", g.moves.length % 2, Number.isFinite(g.ended)]).toEqual([true, true, true, 0, true]);
  expect(games().filter((g) => g.rating && g.opening).length).toBeGreaterThan(0);
  await app.waitFor("text:Updated just now");
});

test("a_games_link_gives_its_board", async () => {
  const card = await cardOf("https://lichess.org/q7ZvsdUF");
  expect([card.title, card.text]).toEqual(["Lance5500 against TryingHard87", "Draw"]);
  expect(card.facts!.map((f) => f.value)).toEqual(["5+3 blitz", "Semi-Slav Defense: Marshall Gambit"]);
  expect([(card.props.trunk as string).length, card.props.move]).toEqual([250, 125]);
  await draw(card, "63. Kc4, as shared");
});
