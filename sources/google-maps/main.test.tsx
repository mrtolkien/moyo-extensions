// Google Maps' card of a link, on a stand-in host and no network: `onLink` reads the place from the address, and gives the map
// of the link's own card as the card's picture; the component draws the map, the pin, the name and the point.
import { expect, open, test } from "nsh/test";
import { placeOf } from "./place";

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
