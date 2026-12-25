// Reddit: it draws the link of a post or of a comment on Reddit as a card, for everyone in the chat. As the person writes such a
// link, Moyo runs this file hidden (`onLink`): it asks Reddit for the post, and gives the card. It has no view to open.
import { onLink } from "moyo/kit";
import { fetchThread } from "./api";
import { isCovered } from "./page";
import { countWords, plainWords, type Thread } from "./thread";

/** What the card says to a member who did not agree to the component. */
function plain(thread: Thread): { title: string; text: string } {
  const by = thread.author ? `u/${thread.author}` : "a deleted account";
  if (thread.is === "post") return { title: thread.title, text: `${thread.community} · ${by}` };
  const said = plainWords(thread.body);
  return { title: said.length > 140 ? `${said.slice(0, 140).trimEnd()}…` : said || "A comment on Reddit", text: `${by} on “${thread.title}” · ${thread.community}` };
}

onLink(async (link) => {
  const found = await fetchThread(link.url, isCovered(link.preview?.description));
  if (!found) return undefined;
  const { thread, pictures } = found;
  return {
    ...plain(thread),
    facts: [
      ...(thread.score !== undefined ? [{ name: "Upvotes", value: countWords(thread.score), icon: "arrow-up" as const }] : []),
      ...(thread.is === "post" && thread.comments !== undefined ? [{ name: "Comments", value: countWords(thread.comments), icon: "message-square" as const }] : []),
    ],
    ...(pictures.length > 0 ? { pictures } : {}),
    colour: "warning",
    component: "card",
    props: { ...thread },
    fullWidth: true,
  };
});
