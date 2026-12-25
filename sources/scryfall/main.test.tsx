// Scryfall's card of a link, on a stand-in host and a stand-in network: `onLink` asks Scryfall's API as the writer writes, and
// gives the card with its picture, its printing, its prices, its legality and the other sets that it was printed in; the
// component is as tall as its picture whatever the tab, with the name, the cost and the tabs beside it: the type and the rules
// text without reminder text, the versions with their prices, or the legality. "Show more" makes room for a view that is cut. The cards are Scryfall's
// answers of 2026-12-19 and 2026-12-21, cut to the fields that the card reads.
import { expect, open, test } from "nsh/test";
import { type Answer, type Card, cardOfAddress, cardOfAnswer, factsOfAnswer, MOST_VERSIONS, type PrintsAnswer, rulesOf, versionsOfSearch } from "./api";
import { partsOf, phoneCard, pictureHeight, pictureWidth, viewsOf } from "./card";
import { dayWords, grouped, priceRows } from "./facts";
import { symbolOf } from "./symbols";

/** The fields of a printing that every format list of Scryfall's has, beside the seven that the card reads. */
const OTHER_FORMATS = { future: "not_legal", historic: "legal", timeless: "legal", brawl: "legal", duel: "legal", oldschool: "not_legal", predh: "legal" };

const CRYPTIC = {
  name: "Cryptic Command",
  mana_cost: "{1}{U}{U}{U}",
  type_line: "Instant",
  oracle_text: "Choose two —\n• Counter target spell.\n• Return target permanent to its owner's hand.\n• Tap all creatures your opponents control.\n• Draw a card.",
  image_uris: { normal: "https://cards.scryfall.io/normal/front/3/0/30f6fca9-003b-4f6b-9d6e-1e88adda4155.jpg?1783935549" },
  set: "ima",
  set_name: "Iconic Masters",
  collector_number: "48",
  rarity: "rare",
  released_at: "2017-11-17",
  prices: { usd: "6.29", usd_foil: "8.56", usd_etched: null, eur: "3.98", eur_foil: "5.93", tix: "0.85" },
  legalities: { standard: "not_legal", pioneer: "not_legal", modern: "legal", legacy: "legal", pauper: "not_legal", vintage: "legal", commander: "legal", ...OTHER_FORMATS },
  prints_search_uri: "https://api.scryfall.com/cards/search?order=released&q=oracleid%3Aa3e51a35-09df-4189-b131-08a21e6a557d&unique=prints",
};
/** Cryptic Command's printings, newest first: 14 in 12 sets, its own Iconic Masters among them. */
const CRYPTIC_PRINTS = {
  has_more: false,
  data: [
    { set: "trc", set_name: "Star Trek Commander", released_at: "2026-11-13", rarity: "rare", prices: { usd: "0.93", eur: "1.73", tix: "0.20" } },
    { set: "trc", set_name: "Star Trek Commander", released_at: "2026-11-13", prices: { usd: "2.20", eur: "4.45", tix: "0.02" } },
    { set: "sld", set_name: "Secret Lair Drop", released_at: "2025-10-13", prices: { usd: null, eur: null, tix: null } },
    { set: "fca", set_name: "Final Fantasy: Through the Ages", released_at: "2025-06-13", prices: { usd: "5.25", eur: "4.86", tix: "0.38" } },
    { set: "plst", set_name: "The List", released_at: "2024-08-02", prices: { usd: "3.84", eur: "3.95", tix: null } },
    { set: "plst", set_name: "The List", released_at: "2020-09-01", prices: { usd: "7.38", eur: "5.85", tix: null } },
    { set: "ppro", set_name: "Pro Tour Promos", released_at: "2020-01-01", prices: { usd: null, eur: null, tix: null } },
    { set: "ima", set_name: "Iconic Masters", released_at: "2017-11-17", prices: { usd: "6.29", eur: "3.98", tix: "0.85" } },
    { set: "mp2", set_name: "Amonkhet Invocations", released_at: "2017-04-28", prices: { usd: null, eur: null, tix: "0.13" } },
    { set: "mm2", set_name: "Modern Masters 2015", released_at: "2015-05-22", prices: { usd: "7.56", eur: "4.26", tix: "0.15" } },
    { set: "mma", set_name: "Modern Masters", released_at: "2013-06-07", prices: { usd: "7.55", eur: "5.07", tix: "0.09" } },
    { set: "prm", set_name: "Magic Online Promos", released_at: "2010-11-04", prices: { usd: null, eur: null, tix: "0.13" } },
    { set: "p09", set_name: "Magic Player Rewards 2009", released_at: "2009-01-01", prices: { usd: null, eur: null, tix: null } },
    { set: "lrw", set_name: "Lorwyn", released_at: "2007-10-12", prices: { usd: "7.73", eur: "5.38", tix: "0.02" } },
  ],
};
const ATRAXA = {
  name: "Atraxa, Grand Unifier",
  mana_cost: "{3}{G}{W}{U}{B}",
  type_line: "Legendary Creature — Phyrexian Angel",
  oracle_text:
    "Flying, vigilance, deathtouch, lifelink\nWhen Atraxa enters, reveal the top ten cards of your library. For each card type, you may put a card of that type from among the revealed cards into your hand. Put the rest on the bottom of your library in a random order. (Artifact, battle, creature, enchantment, instant, land, planeswalker, and sorcery are card types.)",
  power: "7",
  toughness: "7",
  image_uris: { normal: "https://cards.scryfall.io/normal/front/4/a/4a1f905f-1d55-4d02-9d24-e58070793d3f.jpg?1783918003" },
  set: "one",
  set_name: "Phyrexia: All Will Be One",
  collector_number: "196",
  rarity: "mythic",
  released_at: "2023-02-10",
  prices: { usd: "17.11", usd_foil: "21.28", usd_etched: null, eur: "22.14", eur_foil: "27.11", tix: "7.80" },
  legalities: { standard: "not_legal", pioneer: "legal", modern: "legal", legacy: "legal", pauper: "not_legal", vintage: "legal", commander: "legal", ...OTHER_FORMATS },
};
/** Black Lotus of Alpha: no price in dollars, banned in Legacy and Commander, restricted in Vintage. */
const LOTUS = {
  name: "Black Lotus",
  mana_cost: "{0}",
  type_line: "Artifact",
  oracle_text: "{T}, Sacrifice this artifact: Add three mana of any one color.",
  set: "lea",
  set_name: "Limited Edition Alpha",
  collector_number: "232",
  rarity: "rare",
  released_at: "1993-08-05",
  prices: { usd: null, usd_foil: null, usd_etched: null, eur: "33768.47", eur_foil: null, tix: "491.06" },
  legalities: { standard: "not_legal", pioneer: "not_legal", modern: "not_legal", legacy: "banned", pauper: "not_legal", vintage: "restricted", commander: "banned", ...OTHER_FORMATS },
};
/** Black Lotus's printings, newest first: 16 in 11 sets, most of them with no price in dollars. */
const LOTUS_PRINTS = {
  has_more: false,
  data: [
    { set: "ovnt", set_name: "Vintage Championship", released_at: "2023-12-08", prices: { usd: null, eur: null, tix: null } },
    { set: "ovnt", set_name: "Vintage Championship", released_at: "2023-11-24", prices: { usd: null, eur: null, tix: null } },
    { set: "ovnt", set_name: "Vintage Championship", released_at: "2023-11-17", prices: { usd: null, eur: null, tix: null } },
    { set: "30a", set_name: "30th Anniversary Edition", released_at: "2022-11-28", prices: { usd: null, eur: "7500.00", tix: null } },
    { set: "30a", set_name: "30th Anniversary Edition", released_at: "2022-11-28", prices: { usd: null, eur: "2277.81", tix: null } },
    { set: "ydmu", set_name: "Alchemy: Dominaria", released_at: "2022-10-05", prices: { usd: null, eur: null, tix: null } },
    { set: "ovnt", set_name: "Vintage Championship", released_at: "2017-10-19", prices: { usd: null, eur: null, tix: null } },
    { set: "prm", set_name: "Magic Online Promos", released_at: "2014-10-17", prices: { usd: null, eur: null, tix: null } },
    { set: "vma", set_name: "Vintage Masters", released_at: "2014-06-16", rarity: "bonus", prices: { usd: null, eur: null, tix: "63.33" } },
    { set: "ovnt", set_name: "Vintage Championship", released_at: "2003-07-24", prices: { usd: null, eur: null, tix: null } },
    { set: "o90p", set_name: "Oversized 90's Promos", released_at: "1996-07-01", prices: { usd: null, eur: null, tix: null } },
    { set: "cei", set_name: "Intl. Collectors' Edition", released_at: "1993-12-10", prices: { usd: null, eur: "3025.73", tix: null } },
    { set: "ced", set_name: "Collectors' Edition", released_at: "1993-12-10", prices: { usd: "1800.00", eur: "3835.09", tix: null } },
    { set: "2ed", set_name: "Unlimited Edition", released_at: "1993-12-01", prices: { usd: "22549.99", eur: "14595.32", tix: null } },
    { set: "leb", set_name: "Limited Edition Beta", released_at: "1993-10-04", prices: { usd: null, eur: "22454.09", tix: null } },
    { set: "lea", set_name: "Limited Edition Alpha", released_at: "1993-08-05", prices: { usd: null, eur: "33768.47", tix: "491.06" } },
  ],
};
/** Black Lotus as `onLink` gives it, with its other sets. */
const lotusCard = (): Card => ({ ...cardOfAnswer(LOTUS as Answer, "2026-12-21")!.card, versions: versionsOfSearch(LOTUS_PRINTS as PrintsAnswer, "lea") });
const CRYPTIC_URL = "https://scryfall.com/card/ima/48/cryptic-command";
const ATRAXA_URL = "https://scryfall.com/card/one/196/atraxa-grand-unifier";

/** A host whose `ext.linked` keeps what the hidden run gave, for the link `url`. */
function runFor(url: string) {
  const linked: { url: string; card: Record<string, unknown> | null }[] = [];
  return {
    linked,
    host: {
      params: { view: "@link", link: { url } },
      handlers: {
        "ext.linked": (data: unknown) => (linked.push(JSON.parse(String(data))), "null"),
        "ext.call": "null",
      },
    },
  };
}

const network = {
  "GET https://api.scryfall.com/cards/search*": () => ({ status: 200, body: CRYPTIC_PRINTS }),
  "GET https://api.scryfall.com/cards/ima/48": () => ({ status: 200, body: CRYPTIC }),
  "GET https://api.scryfall.com/cards/one/196": () => ({ status: 200, body: ATRAXA }),
  "GET https://cards.scryfall.io/*": () => ({ status: 200, headers: { "content-type": "image/jpeg" }, body: "JPEG" }),
};

test("a_card_address_names_its_set_and_number", () => {
  expect(cardOfAddress(CRYPTIC_URL)).toEqual({ set: "ima", number: "48" });
  expect(cardOfAddress("https://scryfall.com/card/sld/1494★/mox")).toEqual({ set: "sld", number: "1494★" });
  expect(cardOfAddress("https://scryfall.com/search?q=cryptic")).toBe(undefined);
});

test("cryptic_commands_link_gives_its_card_with_its_picture", async () => {
  const run = runFor(CRYPTIC_URL);
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network });
  await app.waitUntil(() => run.linked.length === 1);
  const card = run.linked[0]!.card!;
  expect([run.linked[0]!.url, card.title, card.component, card.colour]).toEqual([CRYPTIC_URL, "Cryptic Command", "card", "secondary"]);
  // The picture travels as a file of the message: Scryfall's bytes, as a data address.
  expect(card.picture).toBe("data:image/jpeg;base64,SlBFRw==");
  const props = card.props as unknown as Card;
  // The prices are of the day that the writer's device read them.
  expect(/^\d{4}-\d{2}-\d{2}$/.test(props.prices!.on)).toBe(true);
  expect(props).toEqual({
    name: "Cryptic Command",
    mana: "{1}{U}{U}{U}",
    type: "Instant",
    text: rulesOf(CRYPTIC.oracle_text),
    printing: { set: "Iconic Masters", code: "ima", number: "48", rarity: "rare", released: "2017-11-17" },
    prices: { usd: "6.29", usdFoil: "8.56", eur: "3.98", tix: "0.85", on: props.prices!.on },
    legal: { standard: "not_legal", pioneer: "not_legal", modern: "legal", legacy: "legal", vintage: "legal", commander: "legal", pauper: "not_legal" },
    versions: versionsOfSearch(CRYPTIC_PRINTS as PrintsAnswer, "ima"),
  });
  // The second request, Scryfall's list of the card's printings, was asked once.
  expect(app.requests().filter((r) => r.url.startsWith("https://api.scryfall.com/cards/search")).length).toBe(1);
  // A hidden run draws nothing.
  expect(app.texts()).toEqual([]);
});

test("atraxas_rules_text_leaves_out_its_reminder_text_and_keeps_its_power", async () => {
  const run = runFor(ATRAXA_URL);
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network });
  await app.waitUntil(() => run.linked.length >= 1);
  const props = run.linked[0]!.card!.props as { text: string; pt: string };
  expect(props.text.includes("(")).toBe(false);
  expect(props.text.split("\n")).toEqual(["Flying, vigilance, deathtouch, lifelink", "When Atraxa enters, reveal the top ten cards of your library. For each card type, you may put a card of that type from among the revealed cards into your hand. Put the rest on the bottom of your library in a random order."]);
  expect(props.pt).toBe("7/7");
});

test("without_the_list_of_printings_the_card_still_goes_with_no_other_sets", async () => {
  const run = runFor(CRYPTIC_URL);
  const failing = { ...network, "GET https://api.scryfall.com/cards/search*": () => ({ status: 500, body: {} }) };
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network: failing });
  await app.waitUntil(() => run.linked.length === 1);
  const props = run.linked[0]!.card!.props as unknown as Card;
  expect([props.name, props.versions, props.prices?.usd]).toEqual(["Cryptic Command", undefined, "6.29"]);
});

test("a_picture_and_a_list_that_never_come_do_not_hold_the_card_back", async () => {
  // A connection that the network lost answers nothing, not even an error: Moyo stops the run after 10 seconds.
  const run = runFor(CRYPTIC_URL);
  const lost = { ...network, "GET https://api.scryfall.com/cards/ima/48": () => ({ delay: 4000, body: CRYPTIC }), "GET https://cards.scryfall.io/*": () => ({ delay: 60_000, body: "" }), "GET https://api.scryfall.com/cards/search*": () => ({ delay: 60_000, body: {} }) };
  const app = await open("./main.tsx", { width: 400, height: 600, clock: {}, host: run.host, network: lost });
  // Scryfall's first answer takes 4 seconds of the 10, and the two others never come.
  await app.clock!.runFor(4100);
  expect([app.requests().length, run.linked.length]).toEqual([3, 0]);
  await app.clock!.runFor(4500);
  await app.waitUntil(() => run.linked.length === 1);
  const card = run.linked[0]!.card!;
  expect([card.title, card.picture, (card.props as unknown as Card).versions]).toEqual(["Cryptic Command", undefined, undefined]);
});

test("with_scryfall_out_of_reach_the_link_keeps_its_own_card", async () => {
  const run = runFor(CRYPTIC_URL);
  // The run says that it has no card: Moyo leaves the link its own.
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network: {} });
  await app.waitUntil(() => run.linked.length >= 1);
  expect(run.linked[0]!.card).toBe(null);
});

test("the_component_draws_the_card_and_asks_for_its_height", async () => {
  const sizes: number[] = [];
  const props = { name: "Atraxa, Grand Unifier", mana: "{3}{G}{W}{U}{B}", type: "Legendary Creature — Phyrexian Angel", text: rulesOf(ATRAXA.oracle_text), pt: "7/7" };
  const app = await open("./card.tsx", {
    width: 480,
    height: 480,
    host: { params: { props, picture: "data:image/jpeg;base64,SlBFRw==" }, handlers: { "ext.size": (data: unknown) => (sizes.push((JSON.parse(String(data)) as { height: number }).height), "null") } },
  });
  await app.waitFor("text:Atraxa, Grand Unifier");
  expect(app.shows("label:{G}")).toBe(true);
  await app.waitUntil(() => sizes.length > 0);
  // As tall as its picture of 252 points, with its 12 points of room above and below.
  await app.waitUntil(() => sizes.at(-1) === 276);
});

test("a_line_of_rules_text_splits_into_its_words_and_its_symbols", () => {
  expect(partsOf("{T}, Sacrifice this artifact: Add three mana of any one color.")).toEqual(["{T}", ", Sacrifice this artifact: Add three mana of any one color."]);
  expect(partsOf("{2}{G}, {T}: Add {C}{C}.")).toEqual(["{2}", "{G}", ", ", "{T}", ": Add ", "{C}", "{C}", "."]);
  expect(partsOf("Flying")).toEqual(["Flying"]);
});

test("every_symbol_of_a_rules_text_has_its_picture", () => {
  for (const symbol of ["T", "Q", "E", "PW", "CHAOS", "TK", "P", "H", "W/U/P", "20", "C", "S", "X"]) expect(symbolOf(symbol) !== undefined).toBe(true);
  // Each one whole: its parts written in, an SVG from its start to its end.
  for (const symbol of ["T", "W/P", "G/U/P", "2/W", "U"]) {
    const svg = decodeURIComponent(symbolOf(symbol)!.slice("data:image/svg+xml,".length));
    expect([svg.startsWith("<svg xmlns="), svg.endsWith("</svg>"), svg.includes("@")]).toEqual([true, true, false]);
  }
  expect(symbolOf("NOPE")).toBe(undefined);
});

test("a_black_symbol_with_no_round_takes_the_texts_colour", () => {
  const svg = (symbol: string) => decodeURIComponent(symbolOf(symbol, "#cdd6f4")!.slice("data:image/svg+xml,".length));
  // {P} and {CHAOS} are black lines alone: on a dark card they would not show.
  expect([svg("P").includes("#cdd6f4"), svg("CHAOS").includes("#000")]).toEqual([true, false]);
  // {T} keeps Scryfall's grey round and black arrow.
  expect([svg("T").includes("#cdd6f4"), svg("T").includes("#0D0F0F")]).toEqual([false, true]);
});

test("black_lotus_draws_its_tap_symbol_in_its_rules_text", async () => {
  const props = { name: "Black Lotus", mana: "{0}", type: "Artifact", text: "{T}, Sacrifice this artifact: Add three mana of any one color." };
  const app = await open("./card.tsx", { width: 480, height: 480, host: { params: { props }, handlers: { "ext.size": "null" } } });
  await app.waitFor("text:Black Lotus");
  // The cost's {0} and the rules text's {T} are pictures: the braces never show as text.
  expect(app.shows("label:{0}")).toBe(true);
  expect(app.shows("label:{T}")).toBe(true);
  expect(app.texts().some((text) => text.includes("{T}"))).toBe(false);
  expect(app.texts().some((text) => text.includes("Sacrifice this artifact"))).toBe(true);
});

test("a_printings_facts_keep_only_what_scryfall_gives_and_the_seven_formats", () => {
  const facts = factsOfAnswer(LOTUS as Answer, "2026-12-21");
  // No price in dollars: nothing stands in for it. A null and the formats past the seven are left out.
  expect(facts.prices).toEqual({ eur: "33768.47", tix: "491.06", on: "2026-12-21" });
  expect(facts.legal).toEqual({ standard: "not_legal", pioneer: "not_legal", modern: "not_legal", legacy: "banned", vintage: "restricted", commander: "banned", pauper: "not_legal" });
  expect(facts.printing).toEqual({ set: "Limited Edition Alpha", code: "lea", number: "232", rarity: "rare", released: "1993-08-05" });
  // An answer with none of them, as a test's cut answer: the card carries none.
  expect(factsOfAnswer({ name: "Plain" } as Answer, "2026-12-21")).toEqual({});
});

test("prices_and_a_printing_read_as_a_person_reads_them", () => {
  expect(priceRows({ eur: "33768.47", tix: "491.06", on: "2026-12-21" })).toEqual([
    { name: "EUR", amount: "€33,768.47" },
    { name: "MTGO", amount: "491.06 tix" },
  ]);
  expect(priceRows({ usd: "17.11", usdFoil: "21.28", on: "2026-12-21" }).map((row) => row.amount)).toEqual(["$17.11", "$21.28"]);
  expect([grouped("0.85"), grouped("1234567.5"), grouped("999")]).toEqual(["0.85", "1,234,567.5", "999"]);
  expect([dayWords("2026-12-21"), dayWords("2027-01-05"), dayWords("soon")]).toEqual(["21 December 2026", "5 January 2027", "soon"]);
});

test("the_other_sets_come_once_each_newest_first_with_their_lowest_price", () => {
  const lotus = versionsOfSearch(LOTUS_PRINTS as PrintsAnswer, "lea");
  // Its own set is left out, each other set comes once, in Scryfall's order, and eight at most: the rest are counted.
  expect(lotus.sets.map((v) => v.code)).toEqual(["ovnt", "30a", "ydmu", "prm", "vma", "o90p", "cei", "ced"]);
  expect([lotus.more, lotus.over]).toEqual([2, undefined]);
  expect(lotus.sets[0]).toEqual({ set: "Vintage Championship", code: "ovnt", year: "2023" });
  // Each has its rarity there, when Scryfall gives it.
  expect(lotus.sets.find((v) => v.code === "vma")).toEqual({ set: "Vintage Masters", code: "vma", year: "2014", rarity: "bonus", price: "63.33 tix" });
  // The lowest of several prices is "from"; dollars first, then euros, then tix.
  expect(lotus.sets.map((v) => v.price ?? "")).toEqual(["", "from €2,277.81", "", "", "63.33 tix", "", "€3,025.73", "$1,800.00"]);
  // Past Scryfall's first page, the list says so.
  expect(versionsOfSearch({ ...LOTUS_PRINTS, has_more: true } as PrintsAnswer, "lea").over).toBe(true);
  // A card printed in its own set alone has no other set.
  expect(versionsOfSearch({ data: [LOTUS_PRINTS.data.at(-1)!] } as PrintsAnswer, "lea")).toEqual({ sets: [], more: 0 });
});

test("a_card_with_its_sets_stays_far_under_the_8_kb_of_props", () => {
  expect(JSON.stringify(lotusCard()).length < 2048).toBe(true);
  // Even with the longest names, eight sets stay small: the list is cut at eight.
  const long = { data: Array.from({ length: 175 }, (_, i) => ({ set: `s${i}`, set_name: "A".repeat(60), released_at: "2020-01-01", rarity: "mythic", prices: { usd: "12345.67" } })) };
  const card = { ...cardOfAnswer(ATRAXA as Answer, "2026-12-21")!.card, versions: versionsOfSearch(long as PrintsAnswer, "one") };
  expect([card.versions.sets.length, card.versions.more, JSON.stringify(card).length < 8 * 1024]).toEqual([MOST_VERSIONS, 175 - MOST_VERSIONS, true]);
});

test("a_phones_card_takes_a_smaller_picture_and_keeps_its_words_on_the_right", () => {
  // A phone's card: 302 points in a chat of a phone of 375, 329 of an iPhone of 402, 390 at a phone's whole width. The tabs keep
  // 188 points beside a picture of 90 to 142 points. 478, a computer's card: the full picture.
  expect([302, 329, 354, 390, 399, 400, 478].map(pictureWidth)).toEqual([90, 105, 130, 142, 142, 180, 180]);
  expect([pictureHeight(180), pictureHeight(142)]).toEqual([252, 199]);
  expect([phoneCard(329), phoneCard(399), phoneCard(400), phoneCard(478), phoneCard(0)]).toEqual([true, true, false, false, false]);
});

/** The component's card of `props`, on a stand-in host that keeps each height that it asks for. */
async function componentOf(props: unknown, width = 480, look?: { touch: boolean }) {
  const sizes: number[] = [];
  const app = await open("./card.tsx", {
    width,
    height: 600,
    host: { params: { props, picture: "data:image/jpeg;base64,SlBFRw==", ...(look ? { look } : {}) }, handlers: { "ext.size": (data: unknown) => (sizes.push((JSON.parse(String(data)) as { height: number }).height), "null") } },
  });
  await app.waitUntil(() => sizes.length > 0);
  return { app, sizes };
}

for (const width of [340, 354, 378, 390, 478]) {
  test(`the_card_is_as_tall_as_its_picture_in_each_tab_${width}`, async () => {
    // Atraxa's name takes two lines on the narrowest of them: that card grows, as the last test says.
    for (const card of width < 350 ? [lotusCard()] : [lotusCard(), cardOfAnswer(ATRAXA as Answer, "2026-12-21")!.card]) {
      const { app, sizes } = await componentOf(card, width);
      const tall = pictureHeight(pictureWidth(width)) + 24;
      await app.waitUntil(() => sizes.at(-1) === tall);
      // The tabs always show, right of the picture, and no word of them is cut.
      for (const text of ["text:Oracle", "text:Versions", "text:Legality"]) {
        const at = app.layout(text)!;
        // A headless run has no font: it takes a letter about 9% wider than Atkinson draws it, up to 17 points over the three tabs.
        const spare = width < 390 ? 17 : 0;
        expect([at.x > 12 + pictureWidth(width), at.x + at.width <= width - 12 + spare, at.clipped]).toEqual([true, true, false]);
      }
      // "Oracle" first, and the prices in "Versions" alone.
      expect([app.shows(`text:${card.type}`), app.shows(`text:${card.printing!.set}`), app.texts().some((text) => /[$€]/.test(text))]).toEqual([true, false, false]);
      await app.press("text:Versions");
      await app.waitFor(`text:${card.printing!.set}`);
      expect(app.shows(`text:${card.type}`)).toBe(false);
      await app.press("text:Legality");
      await app.waitFor("text:Standard");
      await app.wait(50);
      expect(sizes.at(-1)).toBe(tall);
    }
  });
}

test("cryptic_commands_rules_show_whole_beside_the_picture_on_a_computer", async () => {
  const { app, sizes } = await componentOf(cardOfAnswer(CRYPTIC as Answer, "2026-12-21")!.card, 640);
  await app.waitUntil(() => sizes.at(-1) === 276);
  await app.wait(50);
  expect([app.layout("text:• Draw a card.")!.clipped, app.shows("label:Show more"), sizes.at(-1)]).toEqual([false, false, 276]);
  // Two paragraphs stand clearly further apart than two lines of one.
  const [counter, back, tap] = ["• Counter target spell.", "• Return target permanent to its owner's hand.", "• Tap all creatures your opponents control."].map((line) => app.layout(`text:${line}`)!);
  const line = counter!.height;
  expect(tap!.y - (back!.y + back!.height) >= line * 0.25).toBe(true);
});

test("the_legality_shows_whole_beside_the_picture_on_a_computer", async () => {
  const { app } = await componentOf(lotusCard());
  await app.press("text:Legality");
  await app.waitFor("label:Legacy: banned");
  expect(["label:Vintage: restricted", "label:Commander: banned", "label:Modern: not legal", "label:Standard: not legal"].map((s) => app.shows(s))).toEqual([true, true, true, true]);
  // Banned and restricted say it in words too, not by their colour alone.
  expect([app.shows("text:Banned"), app.shows("text:Restricted"), app.layout("text:Pauper")!.clipped, app.shows("label:Show more")]).toEqual([true, true, false, false]);
});

for (const width of [354, 478]) {
  test(`show_more_makes_room_for_the_versions_and_show_less_takes_it_back_${width}`, async () => {
    const { app, sizes } = await componentOf(lotusCard(), width);
    await app.press("text:Versions");
    await app.waitFor("label:Show more");
    await app.wait(50);
    const rest = sizes.at(-1)!;
    await app.press("label:Show more");
    await app.waitFor("label:Show less");
    await app.waitUntil(() => sizes.at(-1)! > rest);
    expect(sizes.at(-1)! <= 480).toBe(true);
    // The printing that was sent, with its code and each price in a pill; then each other set, its price at the right edge.
    expect(["text:Limited Edition Alpha", "text:LEA", width < 400 ? "text:Rare\n1993 · #232" : "text:Rare · 1993 · #232", "text:€33,768.47", "text:491.06 tix", "text:Also printed in"].map((s) => app.shows(s))).toEqual([true, true, true, true, true, true]);
    expect(app.shows("label:30th Anniversary Edition, 2022, from €2,277.81")).toBe(true);
    const [name, code, price] = [app.layout("text:30th Anniversary Edition")!, app.layout("text:30A")!, app.layout("text:€2,277.81")!];
    expect([code.y > name.y, code.x < price.x, Math.abs(price.x + price.width - (width - 12)) <= 1]).toEqual([true, true, true]);
    await app.press("label:Show less");
    await app.waitUntil(() => sizes.at(-1) === rest);
  });
}

test("a_short_text_has_no_show_more_and_a_long_one_opens_whole", async () => {
  const short = await componentOf(lotusCard());
  await short.app.waitFor("text:Artifact");
  await short.app.wait(50);
  expect(short.app.shows("label:Show more")).toBe(false);
  const { app, sizes } = await componentOf(cardOfAnswer(ATRAXA as Answer, "2026-12-21")!.card);
  await app.waitFor("label:Show more");
  await app.press("label:Show more");
  await app.waitFor("label:Show less");
  await app.waitUntil(() => sizes.at(-1)! > 276);
  await app.wait(50);
  // Its end, the power and toughness, is in the card.
  expect([app.layout("text:7/7")!.clipped, sizes.at(-1)! <= 480]).toEqual([false, true]);
});

test("a_text_longer_than_the_tallest_card_scrolls_in_it", async () => {
  const long = { ...cardOfAnswer(ATRAXA as Answer, "2026-12-21")!.card, text: Array.from({ length: 4 }, () => rulesOf(ATRAXA.oracle_text)).join("\n") };
  const { app, sizes } = await componentOf(long, 302);
  await app.waitFor("label:Show more");
  await app.press("label:Show more");
  await app.waitFor("label:Show less");
  await app.waitUntil(() => sizes.at(-1)! > 470);
  const less = app.layout("label:Show less")!;
  expect([sizes.at(-1)! <= 480, app.layout("text:7/7")!.clipped, less.y + less.height <= sizes.at(-1)! - 11]).toEqual([true, true, true]);
});

test("a_card_of_an_earlier_version_shows_its_rules_text_with_no_tabs", async () => {
  // What 1.2 sent: the rules text, no printing, prices, legality or versions.
  const props = { name: "Atraxa, Grand Unifier", mana: "{3}{G}{W}{U}{B}", type: "Legendary Creature — Phyrexian Angel", text: rulesOf(ATRAXA.oracle_text), pt: "7/7" };
  expect(viewsOf(props)).toEqual(["oracle"]);
  const { app } = await componentOf(props);
  await app.waitFor("label:Show more");
  expect([app.shows("text:Oracle"), app.shows("text:Versions"), app.shows("text:Legality"), app.shows("text:Legendary Creature — Phyrexian Angel")]).toEqual([false, false, false, true]);
});

test("versions_sent_by_1_3_show_with_no_rarity", async () => {
  const { app } = await componentOf({ ...lotusCard(), versions: { sets: [{ set: "Vintage Masters", code: "vma", year: "2014", price: "63.33 tix" }], more: 2 } });
  await app.press("text:Versions");
  await app.waitFor("label:Show more");
  await app.press("label:Show more");
  await app.waitFor("label:Vintage Masters, 2014, 63.33 tix");
  expect(app.shows("text:And 2 more sets on Scryfall.")).toBe(true);
});

test("a_printing_with_no_price_and_no_other_set_says_so_in_its_view", async () => {
  const card = { ...cardOfAnswer(CRYPTIC as Answer, "2026-12-21")!.card, prices: { on: "2026-12-21" }, versions: { sets: [], more: 0 } };
  const { app } = await componentOf(card);
  await app.press("text:Versions");
  await app.waitFor("text:Scryfall gives no price for this printing.");
  expect([app.shows("text:Iconic Masters"), app.shows("text:Scryfall knows no other set with this card."), app.shows("text:Also printed in")]).toEqual([true, true, false]);
});

test("under_a_finger_the_tabs_are_32_points_thick_and_take_a_press_over_44", async () => {
  const { app } = await componentOf(lotusCard(), 377, { touch: true });
  await app.waitFor("text:Black Lotus");
  const tabs = app.layout("label:The card's views")!;
  expect(tabs.height).toBe(32);
  // A finger 5 points over the track picks "Versions"; 5 points under it, "Legality".
  const versions = app.layout("text:Versions")!;
  await app.press("text:Versions", { position: { x: 8, y: tabs.y - 5 - versions.y } });
  await app.waitFor("text:Limited Edition Alpha");
  const legality = app.layout("text:Legality")!;
  await app.press("text:Legality", { position: { x: 8, y: tabs.y + tabs.height + 5 - legality.y } });
  await app.waitFor("label:Legacy: banned");
});

test("on_the_narrowest_phone_a_long_name_makes_the_card_taller_and_never_pushes_the_button_out", async () => {
  const { app, sizes } = await componentOf({ ...lotusCard(), name: "Fable of the Mirror-Breaker", mana: "{2}{R}", text: rulesOf(ATRAXA.oracle_text) }, 302);
  await app.waitFor("label:Show more");
  await app.wait(50);
  const button = app.layout("label:Show more")!;
  expect([button.y + button.height <= sizes.at(-1)! - 11, button.clipped]).toEqual([true, false]);
});

for (const touch of [false, true]) {
  test(`no_word_is_smaller_than_a_messages_${touch ? "under_a_finger" : "on_a_computer"}`, async () => {
    // "I just want no text to be smaller than the normal message text size" (the human, 2026-12-25): 16 points in
    // a headless run, which draws Moyo's reading size as a phone does. A Mac draws the same step at 16.5.
    const { app } = await componentOf(lotusCard(), touch ? 378 : 693, { touch });
    const seen: number[] = [];
    const read = () => {
      // `nth=0`: the first place that a text shows, for a year that several sets share.
      for (const text of new Set(app.texts())) if (text !== "") seen.push(app.spanStyle(`text:${text} >> nth=0`).fontSize);
    };
    await app.waitFor("text:Oracle");
    read();
    await app.press("text:Versions");
    await app.press("label:Show more");
    await app.waitFor("label:Show less");
    read();
    await app.press("text:Legality");
    await app.waitFor("text:Pauper");
    read();
    expect([seen.length > 40, Math.min(...seen) >= 15.99]).toEqual([true, true]);
  });
}
