// GitHub Repo: it draws the link of a repository on GitHub as a card, for everyone in the chat. As the person writes such a
// link, Moyo runs this file hidden (`onLink`): it asks GitHub for the repository, and gives the card. It has no view to open.
import { onLink } from "moyo/kit";
import { fetchRepo } from "./api";
import { countWords } from "./repo";

onLink(async (link) => {
  const found = await fetchRepo(link.url);
  if (!found) return undefined;
  const { repo, pictures } = found;
  return {
    title: `${repo.owner}/${repo.name}`,
    ...(repo.about ? { text: repo.about } : {}),
    // A member who did not agree to the component sees these on the plain card.
    facts: [
      { name: "Stars", value: countWords(repo.stars), icon: "star" },
      ...(repo.license ? [{ name: "License", value: repo.license === "custom" ? "Custom license" : repo.license }] : []),
      ...(repo.release ? [{ name: "Latest release", value: repo.release.tag }] : []),
    ],
    ...(pictures.length > 0 ? { pictures } : {}),
    colour: "accent",
    component: "card",
    props: { ...repo },
    fullWidth: true,
  };
});
