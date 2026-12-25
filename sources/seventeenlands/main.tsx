// 17Lands: the link of a card's numbers, of the deck colours, of a deck or of one pick of a draft on 17lands.com becomes a card, for everyone in the
// chat. As the person writes such a link, Moyo runs this file hidden (`onLink`). It has no view to open.
import { onLink } from "moyo/kit";
import { fetchPage } from "./api";
import { colorWords, formatWords, percent } from "./stats";

onLink(async (link) => {
  const found = await fetchPage(link.url);
  if (!found) return undefined;
  const { page, props, pictures } = found;
  // A member who did not agree to the component sees the title, the text and the facts on the plain card.
  const plain = () => {
    if (page === "card") {
      const s = props.ranks.all;
      const facts = [
        ...(s.gih !== undefined ? [{ name: "Win rate when drawn", value: `${percent(s.gih)} when drawn` }] : []),
        ...(s.ata !== undefined ? [{ name: "Average pick", value: `Taken at pick ${s.ata.toFixed(1)}` }] : []),
      ];
      return { title: props.name, text: `${props.set} ${formatWords(props.format)}, data from 17Lands`, facts };
    }
    if (page === "colors") {
      const best = props.ranks.all.rows.slice(0, 3).map((r) => ({ name: colorWords(r.colors), value: `${r.colors} ${percent(r.rate)}` }));
      return { title: `${props.set} deck colors`, text: `${formatWords(props.format)}, data from 17Lands`, facts: best };
    }
    if (page === "pick") {
      const took = props.took.map((at) => props.seen[at]!.n).join(" and ");
      return { title: `${props.set} draft: pack ${props.pack}, pick ${props.pick}`, text: `Took ${took} from ${props.seen.length} cards, on 17Lands` };
    }
    return { title: `${props.set} ${formatWords(props.format)}: ${props.won}–${props.lost}`, text: "A deck on 17Lands" };
  };
  return {
    ...plain(),
    ...(pictures.length > 0 ? { pictures } : {}),
    colour: "secondary" as const,
    component: page,
    props: { ...props },
    fullWidth: true,
  };
});
