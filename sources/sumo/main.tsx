// Sumo: it draws two kinds of links of the Japan Sumo Association's site, for everyone in the chat: the ranking (banzuke), and a
// day's matches (torikumi), whose results stay hidden until each reader asks for them. As the person writes such a link, Moyo
// runs this file hidden (`onLink`): it asks the site, and gives the card. It has no view to open.
import { onLink } from "moyo/kit";
import { fetchPage } from "./api";
import { type Banzuke, daysWords, type Torikumi } from "./facts";
import { dayName, rankName } from "./japanese";

/** The plain card's words, for a member who did not agree to the component: the wrestlers of the two highest ranks. */
function banzukeWords(b: Banzuke): string {
  const of = (rank: string) => b.rows.filter((r) => r.rank === rank).flatMap((r) => [r.east?.name, r.west?.name].filter((n) => !!n));
  if (b.lang === "ja") return ["Yokozuna", "Ozeki"].flatMap((rank) => (of(rank).length > 0 ? [`${rankName(rank, 1)}：${of(rank).join("、")}。`] : [])).join("");
  return ["Yokozuna", "Ozeki"].flatMap((rank) => (of(rank).length > 0 ? [`${rank}: ${of(rank).join(", ")}.`] : [])).join(" ");
}

/** The plain card never gives a result: it has no way to hide one. */
const torikumiWords = (t: Torikumi): string => {
  const fought = t.bouts.some((b) => b.won);
  if (t.lang === "ja") return t.bouts.length === 0 ? `${t.on}。取組はまだ発表されていません。` : `${t.on}。${t.bouts.length}番${fought ? "、結果は公式サイトにあります" : ""}。`;
  return t.bouts.length === 0 ? `${t.on}. The matches are not out yet.` : `${t.on}. ${t.bouts.length} matches${fought ? ", with their results on the site" : ""}.`;
};

onLink(async (link) => {
  const found = await fetchPage(link.url);
  if (!found) return undefined;
  const pictures = found.pictures.length > 0 ? { pictures: found.pictures } : {};
  if (found.page === "banzuke") {
    const b = found.banzuke;
    const ja = b.lang === "ja";
    return { title: ja ? `${b.basho} 番付` : `Banzuke, ${b.basho}`, text: [daysWords(b.from, b.to, b.lang), banzukeWords(b)].filter((part) => part !== "").join(ja ? "。" : ". "), ...pictures, colour: "accent", component: "banzuke", props: { ...b }, fullWidth: true };
  }
  const t = found.torikumi;
  return { title: t.lang === "ja" ? `${t.division} ${dayName(t.day)}` : `${t.division}, day ${t.day}`, text: torikumiWords(t), ...pictures, colour: "accent", component: "torikumi", props: { ...t }, fullWidth: true };
});
