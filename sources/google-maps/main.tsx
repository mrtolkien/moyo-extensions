// Google Maps: it draws a link of a place on Google Maps as the place on its map, for everyone in the chat. As the person writes
// such a link, Moyo runs this file hidden (`onLink`): it reads the place's name from the address, and gives the map that the
// link's own card shows, which the writer's device made, as the card's picture. A short link (`maps.app.goo.gl`) names no place:
// the run asks its one host for the first redirect, without following it, and reads the place from where it leads. It has no
// view to open (`"place": "none"`).
import { onLink } from "moyo/kit";
import { detailWords, isShortLink, type Place, placeOf, placeOfRedirect } from "./place";

/** The place that a short link leads to, or none when its host does not answer with a redirect that names one. */
async function placeOfShort(url: string): Promise<Place | undefined> {
  try {
    const answer = await fetch(url, { redirect: "manual" });
    const location = answer.headers.get("location");
    return location ? placeOfRedirect(location) : undefined;
  } catch {
    return undefined;
  }
}

onLink(async (link) => {
  const place = isShortLink(link.url) ? await placeOfShort(link.url) : placeOf(link.url);
  if (!place) return undefined;
  const detail = detailWords(place);
  return {
    title: place.name,
    ...(detail ? { text: detail } : {}),
    ...(link.preview?.picture ? { picture: link.preview.picture } : {}),
    colour: "success",
    component: "map",
    props: { ...place },
  };
});
