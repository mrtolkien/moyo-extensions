// On the real site, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
import { expect, open, test } from "nsh/test";
import { host } from "./host.fixture";
import type { Game } from "./kept";
import { cardOf, draw } from "./live.fixture";

test("a_players_name_gives_the_newest_games", async () => {
  const h = host();
  const app = await open("./main.tsx", { width: 400, height: 900, host: h, network: "live" });
  await app.type("label:Your name on Chess.com", "hikaru");
  await app.press("text:Show my games");
  const games = () => [...h.records].filter(([k]) => k.startsWith("games/")).map(([, g]) => g as Game);
  await app.waitUntil(() => games().length >= 5, { timeout: 25_000 });
  for (const g of games()) expect([g.opponent !== "", /^(Won|Lost|Draw)/.test(g.result), g.clock !== "", g.moves.length % 2, Number.isFinite(g.ended)]).toEqual([true, true, true, 0, true]);
  expect(games().filter((g) => g.rating && g.opening).length).toBeGreaterThan(0);
  await app.waitFor("text:Updated just now");
});

test("a_quick_games_link_gives_its_board", async () => {
  const quick = await cardOf("https://www.chess.com/game/live/190705388326");
  expect([quick.title, quick.text, quick.facts![0]!.value]).toEqual(["Hikaru against OhanyanEminChess", "White won by resignation", "3+0"]);
  expect([(quick.props.trunk as string).length, quick.props.move]).toEqual([154, 77]);
  await draw(quick, "39. Qxc2, as shared");
});

test("a_daily_games_link_gives_its_board", async () => {
  const daily = await cardOf("https://www.chess.com/game/daily/1034198172");
  expect([daily.title, daily.text, daily.facts![0]!.value, daily.props.move]).toEqual(["erik against crkanoff", "Black won by resignation", "7 days/move", 130]);
});
