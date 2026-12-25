// Sumo's cards, on a stand-in host and a stand-in network that gives the site's own answers (`site.fixture.ts`): a link gives its card,
// the ranking has every wrestler on his side, and a day's results stay hidden, with all that gives them away, until a press.
import { expect, open, test } from "nsh/test";
import { banzukeOf, type BoutAnswer, pageOfAddress, type TorikumiAnswer, torikumiOf } from "./api";
import { before, type Bout, daysWords, groupsOf, record, shortRank, tabsOf, type Torikumi } from "./facts";
import { dayName, homeName, kanji, rankName } from "./japanese";
import { inkOf } from "./png";
import { AFTER, BANZUKE, BEFORE, EMPTY, NAMES } from "./site.fixture";

const SITE = "https://www.sumo.or.jp";
const DAY_URL = "https://www.sumo.or.jp/EnHonbashoMain/torikumi/1/7/";
const none = () => ({});
const day = (answer: TorikumiAnswer): Torikumi => torikumiOf(answer, none)!;

/** A hidden run for the link `url`: `linked` keeps what it gave. */
function runFor(url: string) {
  const linked: { card: Record<string, unknown> | null }[] = [];
  return { linked, host: { params: { view: "@link", link: { url } }, handlers: { "ext.linked": (data: unknown) => (linked.push(JSON.parse(String(data))), "null"), "ext.call": "null" } } };
}

/** The component `view` drawn with `props`, as wide as a chat's card. */
const draw = (view: "banzuke" | "torikumi", props: unknown, width = 378) =>
  open(`./${view}.tsx`, { width, height: 480, host: { params: { props }, handlers: { "ext.size": "null", "ext.keys": "null" } } });

const network = {
  [`GET ${SITE}/EnHonbashoBanzuke/indexAjax/1/1/`]: () => ({ status: 200, body: BANZUKE }),
  [`GET ${SITE}/EnHonbashoMain/torikumiAjax/1/7/`]: () => ({ status: 200, body: AFTER }),
  [`GET ${SITE}/EnHonbashoMain/torikumiAjax/1/1/`]: () => ({ status: 200, body: EMPTY }),
  [`GET ${SITE}/img/*`]: () => ({ status: 404, body: "" }),
};

test("an_address_names_its_page", () => {
  expect(pageOfAddress("https://sumo.or.jp/ResultBanzuke/table/")).toEqual({ lang: "ja", page: "banzuke" });
  expect(pageOfAddress("https://www.sumo.or.jp/EnHonbashoBanzuke/index")).toEqual({ lang: "en", page: "banzuke" });
  expect(pageOfAddress("https://sumo.or.jp/ResultData/torikumi/2/15/")).toEqual({ lang: "ja", page: "torikumi", division: 2, day: 15 });
  expect(pageOfAddress(DAY_URL)).toEqual({ lang: "en", page: "torikumi", division: 1, day: 7 });
  for (const other of ["/EnHonbashoMain/torikumi/1/16/", "/EnHonbashoMain/torikumi/7/1/", "/En/"]) expect(pageOfAddress(`${SITE}${other}`)).toBe(undefined);
  expect(pageOfAddress("https://sumo.or.jp.example.com/ResultBanzuke/table/")).toBe(undefined);
});

test("a_ranking_keeps_each_wrestler_on_his_side", () => {
  const b = banzukeOf(BANZUKE, none)!;
  expect([b.basho, daysWords(b.from, b.to)]).toEqual(["January 2027", "January 10 to 24, 2027"]);
  expect(b.rows.slice(0, 3).map((r) => [r.rank, r.east?.name, r.west?.name])).toEqual([["Yokozuna", "Onosato", "Hoshoryu"], ["Ozeki", "Kirishima", "Kotozakura"], ["Ozeki", "Aonishiki", undefined]]);
  expect(b.rows.at(-1)).toEqual({ rank: "Maegashira", number: 17, east: { name: "Asahifuji", from: "Mongolia", stable: "Isegahama" } });
  expect(groupsOf(b.rows).map((g) => [g.name, g.rows.length])).toEqual([["San’yaku", 5], ["M1–9", 9], ["M10–17", 8]]);
  expect(JSON.stringify(b).length < 6000).toBe(true);
});

test("the_records_before_a_bout_are_those_of_the_night_before", () => {
  const fought = day(AFTER).bouts;
  const waiting = day(BEFORE).bouts;
  const both = (b: Bout) => [record(before(b, "east")), record(before(b, "west"))];
  // The site's own capture of the night before says what each record was, a default's (`fusen`) too.
  expect(fought.map(both)).toEqual(waiting.map((b) => [record(b.east), record(b.west)]));
  expect(fought.some((b) => b.by === "fusen")).toBe(true);
  expect(waiting.some((b) => b.won || b.by)).toBe(false);
});

test("ranks_records_and_tabs", () => {
  expect(["Yokozuna", "Maegashira #17", "Makushita #5", "Guest"].map(shortRank)).toEqual(["Y", "M17", "Ms5", "Guest"]);
  expect(record({ name: "Kotoeiho", rank: "", wins: 6, losses: 2, absent: 6 })).toBe("6–2–6");
  const some = (n: number) => Array.from({ length: n }, (_, i) => ({ by: String(i) }) as Bout);
  expect([0, 8, 14, 21, 60].map((n) => tabsOf(some(n)).map((t) => t.bouts.length))).toEqual([[0], [8], [7, 7], [7, 7, 7], [20, 20, 20]]);
  expect(tabsOf(some(21))[0]!.bouts[0]!.by).toBe("20");
});

test("a_link_to_the_ranking_gives_its_card_without_the_photos_that_do_not_come", async () => {
  const run = runFor("https://www.sumo.or.jp/EnHonbashoBanzuke/index/");
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network });
  await app.waitUntil(() => run.linked.length === 1);
  const card = run.linked[0]!.card!;
  expect([card.title, card.component, card.pictures]).toEqual(["Banzuke, January 2027", "banzuke", undefined]);
  expect(card.text).toBe("January 10 to 24, 2027. Yokozuna: Onosato, Hoshoryu. Ozeki: Kirishima, Kotozakura, Aonishiki.");
});

test("the_plain_card_of_a_day_gives_no_result", async () => {
  const run = runFor(DAY_URL);
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network });
  await app.waitUntil(() => run.linked.length === 1);
  const card = run.linked[0]!.card!;
  expect([card.title, card.text, card.facts]).toEqual(["Makuuchi, day 7", "July 18, 2026. 11 matches, with their results on the site.", undefined]);
});

test("a_stalled_request_is_asked_again", async () => {
  const run = runFor(DAY_URL);
  let asked = 0;
  const stalled = { ...network, [`GET ${SITE}/EnHonbashoMain/torikumiAjax/1/7/`]: () => (++asked === 1 ? { delay: 60_000, body: AFTER } : { status: 200, body: AFTER }) };
  const app = await open("./main.tsx", { width: 400, height: 600, clock: {}, host: run.host, network: stalled });
  await app.clock!.runFor(1000);
  expect([asked, run.linked.length]).toEqual([1, 0]);
  await app.clock!.runFor(1000);
  await app.waitUntil(() => run.linked.length === 1);
  expect([asked, run.linked[0]!.card?.title]).toEqual([2, "Makuuchi, day 7"]);
});

test("a_site_that_fails_gives_no_card", async () => {
  const run = runFor(DAY_URL);
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network: { [`GET ${SITE}/*`]: () => ({ status: 403, body: "" }) } });
  await app.waitUntil(() => run.linked.length === 1);
  expect(run.linked[0]!.card).toBe(null);
  expect(app.requests().length).toBe(3);
});

test("results_are_hidden_until_the_button_shows_them_all", async () => {
  const app = await draw("torikumi", day(AFTER));
  await app.waitFor("text:Hoshoryu");
  expect([app.shows("text:sukuinage"), app.shows("text:Y  4–2"), app.shows("text:Y  5–2")]).toEqual([false, true, false]);
  await app.press("label:Show results");
  await app.waitFor("text:sukuinage");
  expect([app.shows("text:Y  4–2"), app.shows("text:Y  5–2")]).toEqual([false, true]);
  await app.press("label:Hide results");
  await app.waitUntil(() => !app.shows("text:sukuinage"));
});

test("a_press_on_a_bout_shows_its_result_alone", async () => {
  const app = await draw("torikumi", day(AFTER));
  await app.press("label:Hoshoryu, Yokozuna, against Hiradoumi, Maegashira 3. Show the result");
  await app.waitFor("text:sukuinage");
  // Kirishima's bout, two rows down, stays hidden.
  expect([app.shows("text:uwatenage"), app.shows("text:O  5–1")]).toEqual([false, true]);
});

test("a_playoff_shows_with_the_results_alone", async () => {
  const playoff: BoutAnswer = AFTER.TorikumiData!.at(-1)!;
  const app = await draw("torikumi", day({ ...AFTER, FinalMuch: [playoff] }));
  await app.waitFor("text:Hoshoryu");
  expect(app.shows("text:Playoff")).toBe(false);
  await app.press("label:Show results");
  await app.waitFor("text:Playoff");
});

test("a_day_before_its_matches_has_nothing_to_show", async () => {
  const app = await draw("torikumi", day(BEFORE));
  await app.waitFor("text:vs");
  expect(app.shows("label:Show results")).toBe(false);
  const empty = await draw("torikumi", day(EMPTY));
  await empty.waitFor("text:January 10, 2027");
  expect(empty.shows("text:The matches are not out yet. Send the link again once they are, to see them here.")).toBe(true);
});

test("the_ranking_opens_on_the_titled_ranks", async () => {
  const app = await draw("banzuke", banzukeOf(BANZUKE, none), 480);
  await app.waitFor("text:Onosato");
  expect(["Yokozuna", "Ozeki", "Sekiwake", "Komusubi"].every((rank) => app.shows(`text:${rank}`))).toBe(true);
  await app.press("text:M10–17");
  await app.waitFor("text:Asahifuji");
});

test("a_phone_writes_a_titled_rank_with_its_first_letter", async () => {
  const app = await draw("banzuke", banzukeOf(BANZUKE, none));
  await app.waitFor("text:Onosato");
  expect(["Y", "O", "S", "K"].every((rank) => app.shows(`text:${rank}`))).toBe(true);
  expect(app.shows("text:Yokozuna")).toBe(false);
});

test("a_japanese_link_gives_a_japanese_ranking", async () => {
  const run = runFor("https://sumo.or.jp/ResultBanzuke/table/");
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network });
  await app.waitUntil(() => run.linked.length === 1);
  const card = run.linked[0]!.card!;
  expect([card.title, card.text]).toEqual(["令和九年一月場所 番付", "令和9年1月10日〜24日。横綱：Onosato、Hoshoryu。大関：Kirishima、Kotozakura、Aonishiki。"]);
  // A phone spells the ranks out: kanji leave the room.
  const drawn = await draw("banzuke", card.props);
  await drawn.waitFor("text:横綱");
  expect(["大関", "関脇", "小結", "石川県", "モンゴル", "三役以上"].filter((w) => !drawn.shows(`text:${w}`))).toEqual([]);
  await drawn.press("text:前頭一〜九");
  await drawn.waitFor("text:前頭筆頭");
  await drawn.press("text:前頭十〜十七");
  await drawn.waitFor("text:前頭十七");
});

test("a_japanese_day_hides_its_results_and_names_the_moves_in_japanese", async () => {
  const run = runFor("https://sumo.or.jp/ResultData/torikumi/1/7/");
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network });
  await app.waitUntil(() => run.linked.length === 1);
  const card = run.linked[0]!.card!;
  expect([card.title, card.text]).toEqual(["幕内 七日目", "令和8年7月18日。11番、結果は公式サイトにあります。"]);
  const drawn = await draw("torikumi", card.props);
  await drawn.waitFor("text:ほうしょうりゅう");
  expect([drawn.shows("text:掬い投げ"), drawn.shows("text:横綱  4–2")]).toEqual([false, true]);
  await drawn.press("label:結果を表示");
  await drawn.waitFor("text:掬い投げ");
  expect([drawn.shows("text:横綱  5–2"), drawn.shows("text:sukuinage")]).toEqual([true, false]);
  await drawn.press("label:結果を隠す");
  await drawn.waitUntil(() => !drawn.shows("text:掬い投げ"));
});

test("a_name_written_in_kanji_loses_the_reading_under_it", () => {
  const bout = AFTER.TorikumiData![0]!;
  const named = torikumiOf({ ...AFTER, TorikumiData: [{ ...bout, east: { ...bout.east, shikona: "五島<br>(ごしま)", banzuke_name: "幕下五枚目" } }] }, none, "ja")!;
  expect([named.bouts[0]!.east.name, named.bouts[0]!.east.rank]).toEqual(["五島", "幕下五"]);
});

test("japanese_words", () => {
  expect([1, 9, 10, 11, 20, 47].map(kanji)).toEqual(["一", "九", "十", "十一", "二十", "四十七"]);
  expect([1, 2, 8, 14, 15].map(dayName)).toEqual(["初日", "二日目", "中日", "十四日目", "千秋楽"]);
  expect([rankName("Yokozuna", 1), rankName("Maegashira", 1), rankName("Maegashira", 12)]).toEqual(["横綱", "前頭筆頭", "前頭十二"]);
  expect([homeName(1, "Hokkaido"), homeName(28, "Hyogo"), homeName(47, "Okinawa"), homeName(49, "Mongolia"), homeName(99, "Peru")]).toEqual(["北海道", "兵庫県", "沖縄県", "モンゴル", "Peru"]);
});

test("the_ink_of_a_name_is_found", () => {
  const bytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer as ArrayBuffer;
  expect(inkOf(bytes(NAMES.shodai))).toEqual({ left: 41, width: 73 });
  expect(inkOf(bytes(NAMES.onosato))).toEqual({ left: 24, width: 106 });
  // A file cut short, and one of another kind.
  expect([inkOf(bytes(NAMES.shodai).slice(0, 900)), inkOf(new ArrayBuffer(64))]).toEqual([undefined, undefined]);
});
