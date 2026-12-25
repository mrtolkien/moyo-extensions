// The cards that the extension shares, each with the component that draws it, the pictures that it carries, and the plain words
// that a member sees who has not agreed to the component. A link's card has 10 seconds in all, so each one is ready in
// `PATIENCE`: a picture that is late is left out, and the component draws a letter in its place.
import type { CardOfLink } from "moyo/kit";
import { championOf, fetchChampions, itemOf, type Named, paintingOf, squareOf } from "./ddragon";
import { type Ability, bytesOf, type ChampionCard, clock, dayOf, type Item, type Match, type MatchCard, MOST_PROPS, outcome, shownFor, type Tiers } from "./facts";
import { type Ask, fetchTiers, tierPage } from "./lolalytics";
import { fetchBuild, fetchMatch, type Me, matchPage } from "./opgg";
import { picture, Pictures, sheetOf, within } from "./pictures";
import { abilitiesOfPage, fetchPage, itemOfPage, statsOfPage, wikiPage } from "./wiki";

const PATIENCE = 8500;

/** When a card that is asked for now must be ready: a link's steps all share the one moment. */
export const deadline = (): number => Date.now() + PATIENCE;

type Props = NonNullable<CardOfLink["props"]>;
/** The part of a champion's square that is its dark border, on each side. */
const DARK = 0.05;

/** The props as plain JSON, with no value that is `undefined`. */
const propsOf = (value: unknown): Props => JSON.parse(JSON.stringify(value)) as Props;
const pictured = (p: Pictures) => (p.all.length > 0 ? { pictures: p.all } : {});

/** The card of a match, for the player of `me` when they are in it. */
export async function matchCard(match: Match, link?: string, by = deadline()): Promise<CardOfLink> {
  const left = () => Math.min(PATIENCE - 2500, Math.max(500, by - Date.now()));
  const { version, list } = await fetchChampions();
  const shown = shownFor(match);
  const everyone = match.teams.flatMap((t) => t.players);
  const square = (id: number) => squareOf(version, championOf(list, id)?.key ?? "None");
  const icons = [...new Set(everyone.flatMap((p) => p.items))];
  const [face, champions, items] = await Promise.all([shown ? within(picture(square(shown.player.id)), left()) : undefined, sheetOf(everyone.map((p) => square(p.id)), left(), DARK), sheetOf(icons.map((id) => itemOf(version, id)), left())]);
  const p = new Pictures();
  p.add(face);
  const c = p.sheet(champions);
  const i = p.sheet(items);
  const card: MatchCard = { ...match, ...(c ? { champions: c } : {}), ...(i ? { items: i, icons } : {}) };
  // A match of Arena has eighteen players: their items go first when the card is too large to share.
  if (bytesOf(card) > MOST_PROPS) card.teams = card.teams.map((t) => ({ ...t, players: t.players.map((one) => (one.me ? one : { ...one, items: [] })) }));
  const score = match.teams.length === 2 ? `${match.teams[0]!.kills} to ${match.teams[1]!.kills}` : undefined;
  const me = shown?.player;
  return {
    title: me ? `${outcome(match, shown!.team.won)} · ${me.champion} ${me.kills}/${me.deaths}/${me.assists}` : `${match.queue}${score ? ` · ${score}` : ""}`,
    text: [me ? `${me.name} in ${match.queue}` : undefined, dayOf(match.at)].filter((t) => !!t).join(" · "),
    ...pictured(p),
    colour: shown ? (shown.team.won ? "success" : "danger") : "secondary",
    facts: [{ name: "Length", value: clock(match.seconds), icon: "clock" }, ...(score && me ? [{ name: "Kills", value: score }] : [])],
    ...(link ? { links: [{ text: "OP.GG", url: link }] } : {}),
    component: "match",
    fullWidth: true,
    props: propsOf(card),
  };
}

/** A match of the player `me` that OP.GG has, as its card. */
export async function matchLink(game: { id: string; created: string; at: number }, me: Me, by = deadline()): Promise<CardOfLink> {
  // The names of the champions are asked for with the match, and `matchCard` finds them there.
  fetchChampions().catch(() => undefined);
  return matchCard(await fetchMatch(game, me), matchPage(game, me), by);
}

/** The card of an item, from its page on the wiki: none when the page shows no item. */
export async function itemCard(name: string, by = deadline()): Promise<CardOfLink | undefined> {
  const found = itemOfPage(await fetchPage(name));
  if (!found) return undefined;
  const left = Math.min(4000, Math.max(500, by - Date.now()));
  const [face, parts] = await Promise.all([found.picture ? within(picture(found.picture), left) : undefined, sheetOf(found.parts, left)]);
  const p = new Pictures();
  // The parts' sheet names its own place, so it may be the first picture when the item's own did not come.
  p.add(face);
  const sheet = p.sheet(parts);
  const item: Item & { face?: boolean } = { ...found.item, ...(face ? { face: true } : {}), ...(sheet ? { parts: sheet } : {}) };
  return {
    title: item.name,
    text: [...item.stats, ...item.effects.map((e) => `${e.name}: ${e.text}`)].join(" · "),
    ...pictured(p),
    colour: "warning",
    ...(item.cost === undefined ? {} : { facts: [{ name: "Cost", value: `${item.cost} gold` }] }),
    links: [{ text: "Wiki", url: wikiPage(name) }],
    component: "item",
    fullWidth: true,
    props: propsOf(fitted(item, () => item.effects)),
  };
}

/** `card`, with the longest text of `texts` cut again and again until the card fits its 8 KB. */
function fitted<T>(card: T, texts: () => { text: string }[]): T {
  while (bytesOf(card) > MOST_PROPS) {
    const longest = texts().reduce<{ text: string } | undefined>((a, b) => (!a || b.text.length > a.text.length ? b : a), undefined);
    if (!longest || longest.text.length < 80) break;
    longest.text = `${longest.text.slice(0, Math.floor(longest.text.length * 0.8)).replace(/\s+\S*$/, "")}…`;
  }
  return card;
}

/** The card of a champion: its abilities and statistics from the wiki, and how it does from OP.GG. */
export async function championCard(champion: Named, version: string, by = deadline()): Promise<CardOfLink> {
  const left = () => Math.max(500, by - Date.now());
  // The wiki calls "Nunu & Willump" by the first name alone.
  const title = champion.name.replace(/ & .*/, "");
  const build = within(fetchBuild(champion.name), Math.min(6000, left()));
  const art = within(picture(paintingOf(champion.key)), Math.min(5000, left()));
  const portrait = within(picture(squareOf(version, champion.key)), Math.min(5000, left()));
  const page = await within(fetchPage(title), Math.min(6500, left()));
  const found = page ? abilitiesOfPage(page) : [];
  const stats = page ? statsOfPage(page) : [];
  const b = await build;
  if (!b && found.length === 0) throw new Error("Neither the wiki nor OP.GG answered");
  const bought = b ? [...b.items, ...(b.boots ? [b.boots] : [])] : [];
  const drawn = found.filter((a) => a.picture);
  drawn.forEach((a, n) => (a.ability.icon = n));
  const wait = Math.min(3000, left());
  const [painting, face, icons, items] = await Promise.all([art, portrait, sheetOf(drawn.map((a) => a.picture!), wait), sheetOf(bought.map((id) => itemOf(version, id)), wait)]);
  const p = new Pictures();
  p.add(painting);
  p.add(face);
  const square = face ? p.all.length - 1 : undefined;
  const i = p.sheet(icons);
  const s = p.sheet(items);
  const abilities: Ability[] = found.map((a) => a.ability);
  const card: ChampionCard = { name: champion.name, title: champion.title, roles: champion.roles, abilities, stats, ...(painting ? { painting: 0 } : {}), ...(square === undefined ? {} : { square }), ...(b ? { build: b } : {}), ...(i ? { icons: i } : {}), ...(s ? { items: s } : {}) };
  return {
    title: champion.name,
    text: [champion.title.charAt(0).toUpperCase() + champion.title.slice(1), champion.roles.join(", ")].join(" · "),
    ...pictured(p),
    colour: "secondary",
    ...(b ? { facts: [{ name: "Role", value: b.role }, { name: "Wins", value: `${Math.round(b.win)}% wins` }] } : {}),
    links: [{ text: "Wiki", url: wikiPage(title) }],
    component: "champion",
    fullWidth: true,
    props: propsOf(fitted(card, () => abilities)),
  };
}

/** The card of a tier list's ten best champions: of `known`, when the person sees that list already. */
export async function tiersCard(ask: Ask, known?: Awaited<ReturnType<typeof fetchTiers>>, by = deadline()): Promise<CardOfLink | undefined> {
  const [found, { version, list }] = await Promise.all([known ?? fetchTiers(ask), fetchChampions()]);
  if (found.rows.length === 0) return undefined;
  const named = found.rows.map((row) => ({ row, champion: championOf(list, row.id) }));
  const first = named[0]!.champion;
  const left = Math.min(4000, Math.max(500, by - Date.now()));
  const [face, sheet] = await Promise.all([first ? within(picture(squareOf(version, first.key)), left) : undefined, sheetOf(named.map(({ champion }) => squareOf(version, champion?.key ?? "None")), left, DARK)]);
  const p = new Pictures();
  // The plain card shows the best champion's square; the component draws from the sheet alone.
  p.add(face);
  const icons = p.sheet(sheet);
  const card: Tiers = { ...found, rows: named.map(({ row: { id, ...row }, champion }) => ({ champion: champion?.name ?? `Champion ${id}`, ...row })), ...(icons ? { icons } : {}) };
  return {
    title: `${card.lane} · ${card.rank}`,
    text: card.rows.map((row, i) => `${i + 1}. ${row.champion}`).join(" · "),
    ...pictured(p),
    colour: "accent",
    facts: [{ name: "Patch", value: card.patch }],
    links: [{ text: "Lolalytics", url: tierPage(ask) }],
    component: "tiers",
    fullWidth: true,
    props: propsOf(card),
  };
}
