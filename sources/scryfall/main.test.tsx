// Scryfall's card of a link, on a stand-in host and a stand-in network: `onLink` asks Scryfall's API as the writer writes, and
// gives the card with its picture, its printing, its prices and its legality; the component draws the name, the cost, the type
// and the rules text without reminder text, as tall as what it holds, and its tabs show the prices and the legality in the
// same room. The cards are Scryfall's answers of 2026-12-19 and 2026-12-21, cut to the fields that the card reads.
import { expect, open, test } from "nsh/test";
import { type Answer, type Card, cardOfAddress, cardOfAnswer, factsOfAnswer, rulesOf } from "./api";
import { partsOf, viewsOf } from "./card";
import { dayWords, grouped, priceRows, printingLine } from "./facts";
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
  });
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
  await app.waitFor("text:7/7");
  expect(app.shows("label:{G}")).toBe(true);
  await app.waitUntil(() => sizes.length > 0);
  // No shorter than its picture of 200 points, and its 12 points of room above and below.
  expect(sizes.at(-1)! >= 224).toBe(true);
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
  expect(printingLine({ set: "Phyrexia: All Will Be One", code: "one", number: "196", rarity: "mythic", released: "2023-02-10" })).toBe("ONE #196 · Mythic rare · 2023");
});

test("the_longest_card_of_the_tests_stays_far_under_the_8_kb_of_props", () => {
  const card = cardOfAnswer(ATRAXA as Answer, "2026-12-21")!.card;
  expect(JSON.stringify(card).length < 1024).toBe(true);
});

/** The component's card of `props`, on a stand-in host that keeps each height that it asks for. */
async function componentOf(props: unknown, width = 480) {
  const sizes: number[] = [];
  const app = await open("./card.tsx", {
    width,
    height: 600,
    host: { params: { props, picture: "data:image/jpeg;base64,SlBFRw==" }, handlers: { "ext.size": (data: unknown) => (sizes.push((JSON.parse(String(data)) as { height: number }).height), "null") } },
  });
  await app.waitUntil(() => sizes.length > 0);
  return { app, sizes };
}

for (const width of [300, 480]) {
  test(`the_tabs_show_the_prices_and_the_legality_in_the_cards_own_room_${width}`, async () => {
    const { app, sizes } = await componentOf(cardOfAnswer(LOTUS as Answer, "2026-12-21")!.card, width);
    await app.waitFor("text:Black Lotus");
    // "Oracle" first: the rules text, and the other views hidden.
    expect([app.shows("text:Oracle"), app.shows("text:Prices"), app.shows("text:Legality")]).toEqual([true, true, true]);
    expect(app.texts().some((text) => text.includes("Sacrifice this artifact"))).toBe(true);
    expect(app.shows("text:€33,768.47")).toBe(false);
    await app.wait(50);
    const height = sizes.at(-1)!;

    await app.press("text:Prices");
    await app.waitFor("text:€33,768.47");
    expect(["text:Limited Edition Alpha", "text:LEA #232 · Rare · 1993", "text:491.06 tix", "text:Scryfall's prices on 21 December 2026."].map((s) => app.shows(s))).toEqual([true, true, true, true]);
    // Scryfall gave no price in dollars: no row stands for it.
    expect(app.shows("text:USD")).toBe(false);
    expect(app.texts().some((text) => text.includes("Sacrifice this artifact"))).toBe(false);
    await app.wait(50);
    expect(sizes.at(-1)).toBe(height);

    await app.press("text:Legality");
    await app.waitFor("label:Legacy: banned");
    expect(["label:Vintage: restricted", "label:Commander: banned", "label:Modern: not legal", "label:Standard: not legal"].map((s) => app.shows(s))).toEqual([true, true, true, true]);
    // Banned and restricted say it in words too, not by their colour alone.
    expect([app.shows("text:Banned"), app.shows("text:Restricted")]).toEqual([true, true]);
    expect(app.shows("text:€33,768.47")).toBe(false);
    await app.wait(50);
    expect(sizes.at(-1)).toBe(height);

    await app.press("text:Oracle");
    await app.waitUntil(() => app.texts().some((text) => text.includes("Sacrifice this artifact")));
    // The card never changed its height: the hidden views kept their room.
    await app.wait(50);
    expect(sizes.at(-1)).toBe(height);
  });
}

test("a_card_of_an_earlier_version_shows_its_rules_text_with_no_tabs", async () => {
  // What 1.2 sent: the rules text, no printing, prices or legality.
  const props = { name: "Atraxa, Grand Unifier", mana: "{3}{G}{W}{U}{B}", type: "Legendary Creature — Phyrexian Angel", text: rulesOf(ATRAXA.oracle_text), pt: "7/7" };
  expect(viewsOf(props)).toEqual(["oracle"]);
  const { app } = await componentOf(props);
  await app.waitFor("text:7/7");
  expect([app.shows("text:Oracle"), app.shows("text:Prices"), app.shows("text:Legality")]).toEqual([false, false, false]);
});

test("a_printing_with_no_price_says_so_in_its_view", async () => {
  const card = { ...cardOfAnswer(CRYPTIC as Answer, "2026-12-21")!.card, prices: { on: "2026-12-21" } };
  const { app } = await componentOf(card);
  await app.press("text:Prices");
  await app.waitFor("text:Scryfall gives no price for this printing.");
  expect(app.shows("text:Iconic Masters")).toBe(true);
});
