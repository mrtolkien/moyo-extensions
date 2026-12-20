// Scryfall's card of a link, on a stand-in host and a stand-in network: `onLink` asks Scryfall's API as the writer writes, and
// gives the card with its picture; the component draws the name, the cost, the type and the rules text without reminder
// text, as tall as what it holds. The two cards are Scryfall's answers of 2026-12-19, cut to the fields that the card reads.
import { expect, open, test } from "nsh/test";
import { cardOfAddress, rulesOf } from "./api";
import { partsOf } from "./card";
import { symbolOf } from "./symbols";

const CRYPTIC = {
  name: "Cryptic Command",
  mana_cost: "{1}{U}{U}{U}",
  type_line: "Instant",
  oracle_text: "Choose two —\n• Counter target spell.\n• Return target permanent to its owner's hand.\n• Tap all creatures your opponents control.\n• Draw a card.",
  image_uris: { normal: "https://cards.scryfall.io/normal/front/3/0/30f6fca9-003b-4f6b-9d6e-1e88adda4155.jpg?1783935549" },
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
  expect(card.props).toEqual({ name: "Cryptic Command", mana: "{1}{U}{U}{U}", type: "Instant", text: rulesOf(CRYPTIC.oracle_text) });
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
