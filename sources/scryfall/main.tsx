// Scryfall: it draws a Magic card's link as the card itself, for everyone in the chat. As the person writes a link of
// scryfall.com, Moyo runs this file hidden (`onLink`): it asks Scryfall's API for the card, its picture, its printing's prices
// and its legality, and gives the card that the component `card.tsx` draws. It has no view to open (`"place": "none"`): Moyo shows it on its page of the settings alone.
import { onLink } from "moyo/kit";
import { fetchCard } from "./api";

onLink(async (link) => {
  const found = await fetchCard(link.url);
  if (!found) return undefined;
  const { card, picture } = found;
  return {
    title: card.name,
    text: [card.type, card.text].filter((part) => part !== "").join(" · "),
    ...(picture ? { picture } : {}),
    colour: "secondary",
    component: "card",
    props: { ...card },
    // The card takes the chat's whole width on a phone (the human, 2026-12-21: "This should be a full width component on
    // mobile"), under the portrait too. A Moyo before `fullWidth` leaves it out.
    fullWidth: true,
  };
});
