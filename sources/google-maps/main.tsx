// Google Maps: it draws a link of a place on Google Maps as the place on its map, for everyone in the chat. As the person writes
// such a link, Moyo runs this file hidden (`onLink`): it reads the place's name from the address, and gives the map that the
// link's own card shows, which the writer's device made, as the card's picture. It reaches no host, and has no view to
// open (`"place": "none"`).
import { onLink } from "moyo/kit";
import { placeOf, pointWords } from "./place";

onLink((link) => {
  const place = placeOf(link.url);
  if (!place) return undefined;
  return {
    title: place.name,
    ...(pointWords(place) ? { text: pointWords(place) } : {}),
    ...(link.preview?.picture ? { picture: link.preview.picture } : {}),
    colour: "success",
    component: "map",
    props: { ...place },
  };
});
