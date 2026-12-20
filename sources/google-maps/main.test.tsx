// Google Maps' card of a link, on a stand-in host and no network: `onLink` reads the place from the address, and gives the map
// of the link's own card as the card's picture; the component draws the map, the pin, the name and the point.
import { expect, open, test } from "nsh/test";
import { detailWords, isShortLink, placeOf, placeOfRedirect } from "./place";

const URL = "https://www.google.com/maps/place/Calanque+de+Sormiou/@43.2096,5.4183,15z/data=!3m1!4b1";
const MAP = "data:image/webp;base64,UklGRg==";

function runFor(url: string, preview?: { title: string; picture?: string }) {
  const linked: { url: string; card: Record<string, unknown> | null }[] = [];
  return {
    linked,
    host: {
      params: { view: "@link", link: { url, ...(preview ? { preview } : {}) } },
      handlers: { "ext.linked": (data: unknown) => (linked.push(JSON.parse(String(data))), "null"), "ext.call": "null" },
    },
  };
}

test("a_place_is_read_from_its_address", () => {
  expect(placeOf(URL)).toEqual({ name: "Calanque de Sormiou", lat: 43.2096, lng: 5.4183 });
  expect(placeOf("https://google.com/maps/place/Kinkaku-ji%20Temple")).toEqual({ name: "Kinkaku-ji Temple" });
  expect(placeOf("https://www.google.com/maps/search/ramen")).toBe(undefined);
});

test("the_card_of_a_place_carries_the_map_of_the_links_own_card", async () => {
  const run = runFor(URL, { title: "Google Maps", picture: MAP });
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network: {} });
  await app.waitUntil(() => run.linked.length === 1);
  const card = run.linked[0]!.card!;
  expect([card.title, card.text, card.picture, card.component]).toEqual(["Calanque de Sormiou", "43.2096, 5.4183", MAP, "map"]);
});

test("with_no_map_yet_the_card_goes_with_the_name_alone", async () => {
  const run = runFor(URL);
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network: {} });
  await app.waitUntil(() => run.linked.length === 1);
  expect(run.linked[0]!.card!.picture).toBe(undefined);
});

test("the_component_draws_the_map_and_the_name_and_asks_for_its_height", async () => {
  const sizes: number[] = [];
  const app = await open("./map.tsx", {
    width: 480,
    height: 480,
    host: { params: { props: { name: "Calanque de Sormiou", lat: 43.2096, lng: 5.4183 }, picture: MAP }, handlers: { "ext.size": (data: unknown) => (sizes.push((JSON.parse(String(data)) as { height: number }).height), "null") } },
  });
  await app.waitFor("text:Calanque de Sormiou");
  await app.waitFor("text:43.2096, 5.4183");
  await app.waitUntil(() => sizes.length > 0);
  expect(sizes.at(-1)! > 180).toBe(true);
});

const SHORT = "https://maps.app.goo.gl/AJjKakVpsXSaLYis8?g_st=ic";
const RAMEN = "https://maps.google.com?q=Ramen+Maji,+%EF%BC%92F+2+Chome-6-2+Kichijoji+Minamicho,+Musashino,+Tokyo+180-0003&ftid=0x6018ee38590371f9:0x395f29221065102a&entry=gps&g_st=ic";

const redirect = (location: string | null) => ({ "GET https://maps.app.goo.gl/*": () => ({ status: 302, ...(location ? { headers: { location } } : {}), body: "" }) });

test("a_short_link_is_told_from_a_long_one", () => {
  expect(isShortLink(SHORT)).toBe(true);
  expect(isShortLink("https://maps.app.goo.gl/")).toBe(false);
  expect(isShortLink(URL)).toBe(false);
});

test("a_redirect_gives_the_place_by_its_search_a_long_link_or_a_point", () => {
  expect(placeOfRedirect(RAMEN)).toEqual({ name: "Ramen Maji", address: "２F 2 Chome-6-2 Kichijoji Minamicho, Musashino, Tokyo 180-0003" });
  expect(detailWords(placeOfRedirect(RAMEN)!)).toBe("２F 2 Chome-6-2 Kichijoji Minamicho, Musashino, Tokyo 180-0003");
  expect(placeOfRedirect("https://maps.google.com/maps?q=Kinkaku-ji")).toEqual({ name: "Kinkaku-ji" });
  expect(placeOfRedirect(URL)).toEqual({ name: "Calanque de Sormiou", lat: 43.2096, lng: 5.4183 });
  expect(placeOfRedirect("https://www.google.com/maps/search/?api=1&query=Ueno+Park,+Tokyo")).toEqual({ name: "Ueno Park", address: "Tokyo" });
  expect(placeOfRedirect("https://maps.google.com/maps?q=35.6941,139.5818")).toEqual({ name: "Dropped pin", lat: 35.6941, lng: 139.5818 });
  // Another site's address, a page with no search, and a point off the globe name no place.
  expect(placeOfRedirect("https://evil.example/maps?q=Ramen")).toBe(undefined);
  expect(placeOfRedirect("https://consent.google.com/m?continue=x")).toBe(undefined);
  expect(placeOfRedirect("https://maps.google.com/maps?q=135.1,139.5")).toBe(undefined);
});

test("a_short_links_card_is_made_from_its_first_redirect", async () => {
  const run = runFor(SHORT, { title: "Google Maps", picture: MAP });
  const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network: redirect(RAMEN) });
  await app.waitUntil(() => run.linked.length === 1);
  const card = run.linked[0]!.card!;
  expect([card.title, card.text, card.picture, card.component]).toEqual(["Ramen Maji", "２F 2 Chome-6-2 Kichijoji Minamicho, Musashino, Tokyo 180-0003", MAP, "map"]);
  expect(card.props).toEqual({ name: "Ramen Maji", address: "２F 2 Chome-6-2 Kichijoji Minamicho, Musashino, Tokyo 180-0003" });
});

test("a_short_link_that_gives_no_place_keeps_the_links_own_card", async () => {
  for (const network of [redirect(null), redirect("https://consent.google.com/m?continue=x"), {}]) {
    const run = runFor(SHORT, { title: "Google Maps", picture: MAP });
    const app = await open("./main.tsx", { width: 400, height: 600, host: run.host, network });
    await app.waitUntil(() => run.linked.length === 1);
    expect(run.linked[0]!.card).toBe(null);
  }
});

test("the_component_draws_an_address_when_it_has_no_point", async () => {
  const app = await open("./map.tsx", { width: 480, height: 480, host: { params: { props: { name: "Ramen Maji", address: "Musashino, Tokyo" }, picture: MAP }, handlers: { "ext.size": "null" } } });
  await app.waitFor("text:Ramen Maji");
  await app.waitFor("text:Musashino, Tokyo");
});
