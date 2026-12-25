// 17Lands' cards on a stand-in host and a stand-in network: which page of the site gives which card, what each carries, how
// small it stays, and what it draws. The set is a small one of the shape that `data/17lands/build.py` writes, and the draft is
// cut from 17Lands' own answers of 2026-12-25.
import { expect, open, test } from "nsh/test";
import { colorsOf, type DeckAnswer, deckOf, type PicksAnswer, pickOf, type SetFile, statsOf, wantedOf } from "./api";
import { besideOf, type Deck, dayWords, formatWords, lackedOf, type Named, type PickSeen, placeWords, points, valueOf } from "./stats";
import { isWebp, packed, pictureAt } from "./pictures";

const ID = "0123456789abcdef0123456789abcdef";
const Q = "expansion=TRK&format=PremierDraft&time_period=ALL_TIME";
const CARD_URL = `https://www.17lands.com/card_data/details?card_id=106593&${Q}`;
const DATA = "GET https://raw.githubusercontent.com/mrtolkien/moyo-extensions/main/data/17lands/TRK.PremierDraft.json";
const SCRYFALL = "GET https://api.scryfall.com/cards/arena/106593";

type Pair = [number, number];
const counts = (gih: Pair, by: Record<string, Pair> = {}) => ({ gih, oh: [300, 600] as Pair, gns: [500, 1000] as Pair, gp: [550, 1000] as Pair, ata: 5.25, alsa: 6.5, by });
const card = (n: string, gih: Pair, by?: Record<string, Pair>) => ({ n, r: "common", all: counts(gih, by), high: counts([gih[0] / 2, gih[1] / 2]), mythic: counts([50, 99]) });
const FILE: SetFile = {
  set: "TRK",
  format: "PremierDraft",
  to: "2026-12-05",
  colors: { all: { BR: [580, 1000], UB: [500, 1000], WUBRG: [3, 5], URG: [56, 100] }, high: { BR: [310, 500] }, mythic: { BR: [70, 100] } },
  cards: {
    "106593": card("Excalbian Gamemaster", [660, 1000], { UG: [70, 101], RG: [130, 200], WU: [9, 99], WB: [100, 150] }),
    "2": card("Middle", [550, 1000]),
    "3": card("Low", [450, 1000]),
    "4": card("Rarely drawn", [90, 100]),
  },
};
const FACE = { name: "Excalbian Gamemaster", mana_cost: "{5}{W}", type_line: "Creature — Excalbian", oracle_text: "Flying (It flies.)\n{T}: Draw a card.", power: "6", toughness: "6", image_uris: { grid: "https://cards.scryfall.io/grid/front/3/1/x.webp" } };

const c = (name: string, mana_cost: string, types = ["Creature"]) => ({ name, mana_cost, types, image_url: "https://cards.17landscapes.com/display/front/4/e/4eaac4fd-95f5-4f38-b593-0101e79a20f9.webp?1" });
const BOLT = c("Lightning Bolt", "{R}", ["Instant"]);
const TITAN = c("Sun Titan", "{4}{W}{W}");
const PASSAGE = c("Fabled Passage", "", ["Land"]);
const PICKS: PicksAnswer = {
  expansion: "Cube",
  picks: [
    { pack_number: 0, pick_number: 0, pick: BOLT, picks: [BOLT], available: [TITAN, BOLT] },
    { pack_number: 1, pick_number: 0, pick: TITAN, picks: [TITAN], available: [TITAN] },
    { pack_number: 1, pick_number: 1, pick: PASSAGE, picks: [PASSAGE], available: [PASSAGE, TITAN, BOLT] },
  ],
};
const DECK: DeckAnswer & { screen_name: string } = {
  cards: { "1": BOLT, "2": TITAN, "3": c("Forest", "", ["Basic Land - Forest"]) },
  decks: [
    { groups: [{ name: "Maindeck", cards: [3, 3, 2, 1] }, { name: "Sideboard", cards: [2] }], colors: "Rw" },
    { groups: [{ name: "Maindeck", cards: [1] }], colors: "R" },
  ],
  most_common_deck_index: 1,
  first_pick_time: "2023-08-27T21:06:07",
  expansion: "Cube",
  format: "OpenDraft_D2_Draft2B_Bo3",
  wins: 4,
  losses: 1,
  screen_name: "A player#12345",
};

type Linked = { card: { title: string; component: string; props: unknown; pictures?: string[]; fullWidth?: boolean } | null };

async function linked(url: string, network: object): Promise<Linked> {
  const got: Linked[] = [];
  const host = { params: { view: "@link", link: { url } }, handlers: { "ext.linked": (data: unknown) => (got.push(JSON.parse(String(data)) as Linked), "null"), "ext.call": "null" } };
  const app = await open("./main.tsx", { width: 400, height: 600, host, network: network as never });
  await app.waitUntil(() => got.length > 0, { timeout: 9000 });
  return got[0]!;
}

/** A picture of the shape of a WebP, whose bytes say which it is. */
function webp(n: number, size = 9000): Uint8Array {
  const bytes = new Uint8Array(size).fill(n);
  bytes.set([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]);
  new DataView(bytes.buffer).setUint32(4, size - 8, true);
  return bytes;
}

async function drawn(file: string, props: unknown, width = 480, pictures = ["data:image/webp;base64,UklGRg=="]) {
  const sizes: number[] = [];
  const app = await open(file, { width, height: 480, platform: width >= 400 ? "macos" : "ios", host: { params: { props, picture: pictures[0], pictures } as never, handlers: { "ext.size": (data: unknown) => (sizes.push((JSON.parse(String(data)) as { height: number }).height), "null") } } });
  await app.waitUntil(() => sizes.length > 0);
  return { app, sizes };
}

test("each_page_of_the_site_gives_its_card_and_another_page_none", () => {
  expect(wantedOf(CARD_URL)).toEqual({ page: "card", set: "TRK", format: "PremierDraft", id: "106593" });
  expect(wantedOf(`https://www.17lands.com/deck_color_data?${Q}`)).toEqual({ page: "colors", set: "TRK", format: "PremierDraft" });
  expect(wantedOf(`https://www.17lands.com/draft/${ID}/2/5`)).toEqual({ page: "pick", id: ID, pack: 2, pick: 5 });
  expect(wantedOf(`https://www.17lands.com/draft/${ID}`)).toEqual({ page: "pick", id: ID, pack: 1, pick: 1 });
  expect(wantedOf(`https://www.17lands.com/history/events?start=2019-01-01&deck=${ID}%2F3`)).toEqual({ page: "deck", id: ID, deck: 3 });
  expect(wantedOf(`https://www.17lands.com/deck/${ID}/0`)).toEqual({ page: "deck", id: ID, deck: 0 });
  for (const other of ["history/events", "draft/short", "card_data/details?card_id=1", "deck_color_data?expansion=../../x", "leaderboard"]) expect(wantedOf(`https://www.17lands.com/${other}`)).toBe(undefined);
});

test("a_cards_numbers_leave_out_what_too_few_games_say", () => {
  const s = statsOf(FILE, FILE.cards["106593"]!, "{5}{W}").ranks.all;
  expect([s.gih, s.oh, s.place, s.of, s.column]).toEqual([0.66, 0.5, 1, 3, 23]);
  expect(points(s.iwd!)).toBe("+16.0");
  // A pair of 99 drawn copies is left out, and the pair that drew it most comes first.
  expect(s.pairs.map((p) => p.colors)).toEqual(["RG", "WB", "UG"]);
  // A white card is splashed in a deck of other colours.
  expect(s.pairs.map((p) => p.splash)).toEqual(["W", undefined, "W"]);
  const rare = statsOf(FILE, FILE.cards["4"]!, "").ranks.all;
  expect([rare.gih, rare.place, rare.shape]).toEqual([undefined, undefined, undefined]);
});

test("each_group_of_ranks_has_its_own_numbers_and_a_format_with_no_ranks_has_one", () => {
  const { all, high, mythic } = statsOf(FILE, FILE.cards["106593"]!, "{5}{W}").ranks;
  expect([all.gih, high!.gih, high!.draws, mythic!.gih, mythic!.draws]).toEqual([0.66, 0.66, 500, undefined, 99]);
  const traditional = { ...FILE, colors: { ...FILE.colors, high: {}, mythic: {} } };
  expect(Object.keys(statsOf(traditional, FILE.cards["2"]!, "").ranks)).toEqual(["all"]);
  expect(Object.keys(colorsOf(traditional).ranks)).toEqual(["all"]);
});

test("a_cost_lacks_the_colours_that_a_deck_cannot_pay", () => {
  expect([["{5}{W}", "UG"], ["{5}{W}", "WG"], ["{W/U}{G}", "UR"], ["{2/W}{U/P}", "BR"], ["{W}{U}{W}", "BR"], ["{4}", "BR"]].map(([m, d]) => lackedOf(m!, d!))).toEqual(["W", "", "G", "", "WU", ""]);
});

test("many_pictures_travel_in_few_files_and_come_out_whole", () => {
  const sent = Array.from({ length: 30 }, (_, i) => (i === 5 ? undefined : webp(i, 9000 + 2 * i)));
  const { files, places } = packed(sent);
  expect(files.length).toBe(2);
  const bytesOf = (address: string) => Uint8Array.from(atob(address.split(",")[1]!), (c) => c.charCodeAt(0));
  for (const file of files) expect([isWebp(bytesOf(file)), bytesOf(file).length <= 200 * 1024]).toEqual([true, true]);
  for (const [i, picture] of sent.entries()) {
    const out = pictureAt(files, places[i]);
    // Past its size a file's own picture has the others, and another has up to two bytes that no reader looks at.
    expect(out && [...bytesOf(out).slice(12, picture!.length)].every((b) => b === i)).toBe(picture && true);
  }
  // No more than four files go.
  expect(packed(Array.from({ length: 5 }, () => webp(1, 190000))).places.map((p) => p?.[0])).toEqual([0, 1, 2, 3, undefined]);
});

test("the_colours_come_best_first_with_the_pairs_and_other_common_decks", () => {
  const s = colorsOf(FILE).ranks.all;
  expect(s.rows.map((r) => r.colors)).toEqual(["BR", "URG", "UB"]);
  expect(s.rows[0]!.note).toBe("48% of decks");
});

test("a_pick_holds_its_pack_and_the_cards_before_it", () => {
  const found = pickOf(PICKS, 2, 2)!;
  expect(found.seen.seen.map((x) => x.n)).toEqual(["Lightning Bolt", "Sun Titan", "Fabled Passage"]);
  expect(found.seen.took).toEqual([2]);
  expect(found.seen.before.map((x) => x.n)).toEqual(["Lightning Bolt", "Sun Titan"]);
  expect(found.thumbs[0]).toBe("https://cards.scryfall.io/thumb/front/4/e/4eaac4fd-95f5-4f38-b593-0101e79a20f9.webp");
  expect(pickOf(PICKS, 3, 9)).toBe(undefined);
});

test("the_longest_pick_and_deck_stay_under_the_8_kb_of_props", () => {
  const weight = (props: { seen?: Named[]; cards?: Named[] }) => {
    for (const x of props.seen ?? props.cards ?? []) x.at = [1, 123456, 134567];
    return JSON.stringify(props).length;
  };
  const long = (i: number) => c(`${"A long name of a card ".repeat(2)}${i}`, "{2}{W/U}{W/U}{G}");
  const picks = Array.from({ length: 45 }, (_, i) => ({ pack_number: Math.floor(i / 15), pick_number: i % 15, pick: long(i), picks: [long(i)], available: Array.from({ length: 15 }, (_, j) => long(i + j)) }));
  expect(weight(pickOf({ expansion: "Cube", picks }, 3, 15)!.seen) < 8 * 1024).toBe(true);
  const ids = Array.from({ length: 45 }, (_, i) => i);
  const deck = deckOf({ ...DECK, cards: Object.fromEntries(ids.map((i) => [i, long(i)])), decks: [{ groups: [{ name: "Maindeck", cards: ids.slice(0, 30) }, { name: "Sideboard", cards: ids.slice(30) }] }] }, 0)!.deck;
  expect(weight(deck) < 8 * 1024).toBe(true);
});

test("a_deck_counts_its_cards_and_never_names_the_player", () => {
  const { deck, thumbs } = deckOf(DECK, 0)!;
  expect([deck.side.map((x) => x.n), thumbs.length]).toEqual([["Sun Titan"], 3]);
  expect(deck.cards.map((x) => `${x.count} ${x.n}`)).toEqual(["1 Lightning Bolt", "1 Sun Titan", "2 Forest"]);
  expect(JSON.stringify(deck).includes("12345")).toBe(false);
  // With no deck in the link, the one that was played most.
  expect(deckOf(DECK)!.deck.cards.length).toBe(1);
});

test("words_and_costs_read_as_a_person_reads_them", () => {
  expect(["{X}{2}{W/U}", "{10}", "", "{G}{G}"].map(valueOf)).toEqual([3, 10, 0, 2]);
  expect([1, 2, 3, 11, 22, 112].map(placeWords)).toEqual(["1st", "2nd", "3rd", "11th", "22nd", "112th"]);
  expect([formatWords("PremierDraft"), formatWords("OpenDraft_D2_Draft2B_Bo3"), dayWords("2026-12-05")]).toEqual(["Premier Draft", "Open Draft", "5 Dec 2026"]);
});

test("a_cards_link_gives_its_numbers_and_its_picture", async () => {
  const { card } = await linked(CARD_URL, { [DATA]: () => ({ status: 200, body: FILE }), [SCRYFALL]: () => ({ status: 200, body: FACE }), "GET https://cards.scryfall.io/*": () => ({ status: 200, body: String.fromCharCode(...webp(1)) }) });
  expect([card!.title, card!.component, card!.fullWidth, card!.pictures!.length]).toEqual(["Excalbian Gamemaster", "card", true, 1]);
  const props = card!.props as { text: string; mana: string; ranks: { all: { gih: number } } };
  expect([props.text, props.mana, props.ranks.all.gih]).toEqual(["Flying\n{T}: Draw a card.", "{5}{W}", 0.66]);
});

test("with_scryfall_out_of_reach_the_numbers_still_go", async () => {
  const { card } = await linked(CARD_URL, { [DATA]: () => ({ status: 200, body: FILE }) });
  expect([card!.title, card!.pictures]).toEqual(["Excalbian Gamemaster", undefined]);
});

test("a_set_with_no_numbers_leaves_the_link_its_own_card", async () => {
  expect((await linked(CARD_URL, { [DATA]: () => ({ status: 404, body: "" }), [SCRYFALL]: () => ({ status: 200, body: FACE }) })).card).toBe(null);
});

test("a_picks_link_and_a_history_link_give_their_cards_with_no_sign_in", async () => {
  const pick = await linked(`https://www.17lands.com/draft/${ID}/2/2`, { [`GET https://www.17lands.com/data/draft?draft_id=${ID}`]: () => ({ status: 200, body: PICKS }), "GET https://cards.scryfall.io/*": () => ({ status: 200, body: String.fromCharCode(...webp(1)) }) });
  expect([pick.card!.title, pick.card!.component, pick.card!.pictures!.length]).toEqual(["Cube draft: pack 2, pick 2", "pick", 1]);
  // The card taken is the file's own picture, which a member sees who did not agree to the component.
  expect((pick.card!.props as PickSeen).seen.map((x) => x.at?.[2] === -1)).toEqual([false, false, true]);
  const deck = await linked(`https://www.17lands.com/history/events?deck=${ID}%2F0`, { [`GET https://www.17lands.com/data/event_preview?draft_id=${ID}`]: () => ({ status: 200, body: DECK }) });
  expect([deck.card!.title, deck.card!.component, deck.card!.pictures]).toEqual(["Cube Open Draft: 4–1", "deck", undefined]);
});

test("a_deck_goes_in_time_with_the_pictures_that_came", async () => {
  const start = Date.now();
  let n = 0;
  const { card } = await linked(`https://www.17lands.com/deck/${ID}/0`, {
    [`GET https://www.17lands.com/data/event_preview?draft_id=${ID}`]: () => ({ status: 200, body: { ...DECK, cards: { ...DECK.cards, "2": c("Sun Titan", "{4}{W}{W}") } } }),
    "GET https://cards.scryfall.io/*": () => ({ status: 200, body: String.fromCharCode(...webp(1)), delay: n++ === 0 ? 0 : 60_000 }),
  });
  expect(Date.now() - start < 8000).toBe(true);
  expect([card!.component, card!.pictures!.length]).toEqual(["deck", 1]);
  expect((card!.props as Deck).cards.filter((x) => x.at).length).toBe(1);
});

const PROPS = { name: "Excalbian Gamemaster", mana: "{5}{W}", type: "Creature — Excalbian", text: "{T}: Draw a card.", pt: "6/6", ...statsOf(FILE, FILE.cards["106593"]!, "{5}{W}") };

test("the_card_shows_its_numbers_first_whole_and_with_their_source", async () => {
  const { app } = await drawn("./card.tsx", PROPS);
  await app.waitFor("text:66.0%");
  for (const text of ["1st of 3", "Last seen at", "TRK Premier Draft. Data from 17Lands, up to 5 Dec 2026."]) expect(app.shows(`text:${text}`)).toBe(true);
  expect(app.shows("text:Show more")).toBe(false);
  await app.press("text:Decks");
  await app.waitFor("text:Win rate by deck, against 66.0% overall");
  for (const text of ["Main color", "Splashed", "65.0%"]) expect(app.shows(`text:${text}`)).toBe(true);
  expect(app.shows("label:red and green, splashing white, wins 65.0%, 200")).toBe(true);
  await app.press("text:Mythic");
  await app.waitFor("text:Only 99 draws by mythic players: too few to compare its decks.");
  await app.press("text:Data");
  await app.waitFor("text:Only 99 draws by mythic players: too few for a win rate.");
  await app.press("text:Diamond+");
  await app.waitFor("text:wins in 500 draws");
  await app.press("text:Text");
  await app.waitFor("text:Creature — Excalbian");
});

test("a_phones_card_keeps_every_number", async () => {
  const { app } = await drawn("./card.tsx", PROPS, 330);
  for (const text of ["Opening hand", "In the deck", "If drawn", "Taken at pick", "Last seen at"]) await app.waitFor(`text:${text}`);
});

test("the_chart_of_colours_shows_each_win_rate", async () => {
  const { app } = await drawn("./colors.tsx", colorsOf(FILE));
  for (const text of ["TRK deck colors", "58.0%", "56.0%", "50.0%"]) await app.waitFor(`text:${text}`);
  await app.press("text:Mythic");
  await app.waitFor("text:70.0%");
});

const PACK = packed(Array.from({ length: 30 }, (_, i) => webp(i)));
const named = (n: number, of: string, from = 0) => Array.from({ length: n }, (_, i) => ({ n: `${of} ${i}`, m: "{1}{G}", at: PACK.places[from + i] }));

test("a_late_pick_fits_the_tallest_card_and_shows_its_pack_its_names_and_the_cards_before_it", async () => {
  for (const width of [700, 330]) {
    const { app, sizes } = await drawn("./pick.tsx", { set: "Cube", pack: 3, pick: 1, seen: named(15, "Seen"), took: [4], before: named(30, "Before") }, width, PACK.files);
    await app.waitFor("label:Seen 4, taken");
    expect(app.shows("label:Seen 14")).toBe(true);
    await app.press("text:List");
    await app.waitFor("text:Seen 14");
    await app.press("text:Before · 30");
    // The longest list opens on a phone, and scrolls there.
    if (width < 400) await app.press("text:Show more");
    await app.waitFor("text:Before 12");
    expect(Math.max(...sizes) <= 480 || `the heights were ${sizes.join(", ")}`).toBe(true);
  }
});

test("a_deck_shows_its_piles_its_counts_and_its_sideboard", async () => {
  const deck: Deck = { ...deckOf(DECK, 0)!.deck, cards: deckOf(DECK, 0)!.deck.cards.map((x, i) => ({ ...x, at: PACK.places[i] })) };
  const { app } = await drawn("./deck.tsx", deck, 480, PACK.files);
  for (const text of ["4–1", "Cube Open Draft", "×2"]) await app.waitFor(`text:${text}`);
  expect([app.shows("label:Lands, 2"), app.shows("text:Lands")]).toEqual([true, false]);
  expect(app.shows("text:List")).toBe(false);
  // The card under the pointer shows large, and goes with it.
  const pictures = () => app.count("label:Sun Titan");
  const before = pictures();
  await app.hover("label:Sun Titan");
  await app.waitUntil(() => pictures() > before);
  await app.hover("text:4–1");
  await app.waitUntil(() => pictures() === before);
  await app.press("text:Sideboard · 1");
  await app.waitFor("text:Sun Titan");
});

test("the_large_card_stands_beside_the_pile_under_the_pointer", () => {
  const width = 700;
  for (let i = 0; i < 7; i += 1) {
    const pile = { left: 12 + i * 97, right: 12 + i * 97 + 91 };
    const at = besideOf(pile, 200, width);
    expect([at >= 0 && at + 200 <= width, at >= pile.right || at + 200 <= pile.left]).toEqual([true, true]);
  }
});

test("a_deck_with_no_pictures_shows_its_names_in_the_piles", async () => {
  const { app } = await drawn("./deck.tsx", deckOf(DECK, 0)!.deck, 480, []);
  await app.waitFor("text:Forest");
  await app.waitFor("text:×2");
});

test("a_picture_that_fails_once_is_asked_for_again", async () => {
  let n = 0;
  const { card } = await linked(`https://www.17lands.com/deck/${ID}/0`, {
    [`GET https://www.17lands.com/data/event_preview?draft_id=${ID}`]: () => ({ status: 200, body: DECK }),
    "GET https://cards.scryfall.io/*": () => (n++ < 2 ? { error: "reset" } : { status: 200, body: String.fromCharCode(...webp(1)) }),
  });
  expect((card!.props as Deck).cards.every((x) => x.at)).toBe(true);
});
