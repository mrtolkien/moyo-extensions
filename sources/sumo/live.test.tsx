// On the real site, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
import { expect, open, test } from "nsh/test";
import { cardOf, draw } from "./live.fixture";

const RANKS = ["Yokozuna", "Ozeki", "Sekiwake", "Komusubi", "Maegashira"];

test("the_ranking_gives_every_wrestler_of_the_top_division", async () => {
  const card = await cardOf("https://www.sumo.or.jp/EnHonbashoBanzuke/index/");
  expect(/^Banzuke, (January|March|May|July|September|November) \d{4}$/.test(card.title)).toBe(true);
  const rows = card.props.rows as { rank: string; east?: { name: string; from: string; stable: string }; west?: { name: string } }[];
  expect(rows.flatMap((r) => [r.east, r.west]).filter((m) => m?.name).length).toBeGreaterThan(35);
  expect(rows.every((r) => RANKS.includes(r.rank))).toBe(true);
  expect(rows.flatMap((r) => (r.east ? [r.east] : [])).every((m) => m.name && m.from && m.stable)).toBe(true);
  expect([card.props.from, card.props.to].every((d) => /^\d{4}-\d\d-\d\d$/.test(String(d)))).toBe(true);
  await draw(card, rows[0]!.east!.name);
});

for (const [lang, url] of [["english", "https://www.sumo.or.jp/EnHonbashoMain/torikumi/1/1/"], ["japanese", "https://www.sumo.or.jp/ResultData/torikumi/1/1/"]] as const) {
  test(`a_day_in_${lang}_gives_its_matches_once_they_are_out`, async () => {
    const card = await cardOf(url);
    expect(card.title).toBe(lang === "english" ? "Makuuchi, day 1" : "幕内 初日");
    const { on, bouts } = card.props as { on: string; bouts: { east: { name: string }; west: { name: string }; won?: string }[] };
    // The site names the day in each language. Between two tournaments it gives the next one, with no matches yet.
    if (lang === "japanese") expect(on).toContain("令和");
    else if (Date.parse(on) + 2 * 86_400_000 < Date.now()) expect(bouts.filter((b) => b.won && b.east.name && b.west.name).length).toBeGreaterThan(15);
    else expect(Date.parse(on)).toBeGreaterThan(0);
    await draw(card);
  });
}

test("the_photos_and_the_drawn_names_come", async () => {
  // Onosato, by his number on the site.
  const ask = ["https://www.sumo.or.jp/img/sumo_data/rikishi/60x60/20230048.jpg", "https://www.sumo.or.jp/img/top/banzuke_small/20230048_yoko_b_shikona.png"];
  const app = await open("./photo.fixture.tsx", { width: 300, height: 200, host: { params: { ask }, handlers: { "ext.call": "null" } }, network: "live" });
  await app.waitFor("text:200 image/jpeg whole, 200 image/png whole", { timeout: 10_000 });
});

// A sheet that comes out empty is left out of the card, so its count says that the photos were drawn. With no size and no `host`, which
// a run on a device or on the Mac refuses.
test("the_photos_are_drawn_on_their_sheets_where_there_is_a_canvas", async () => {
  const app = await open("./sheet.fixture.tsx", { network: "live" });
  await app.waitFor("text:/^(2 sheets|no canvas here)$/", { timeout: 12_000 });
});
