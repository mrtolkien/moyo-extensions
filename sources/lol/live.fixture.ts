// The real sites, for `live.test.tsx`: the card that a real link gives, and that card as a chat draws it. No answer is
// saved here: a test fails when the site changes. Each extension has this same file.
import { type App, open } from "nsh/test";

export interface Card {
  title: string;
  text?: string;
  facts?: { name: string; value: string }[];
  picture?: string;
  pictures?: string[];
  component: string;
  props: Record<string, unknown>;
}

/** Moyo stops the hidden run of a link after this time. */
const PATIENCE = 10_000;

/** The card that the extension makes of `url`, from the site as it is now. */
export async function cardOf(url: string): Promise<Card> {
  const linked: { card: Card | null }[] = [];
  const handlers = { "ext.linked": (data: unknown) => (linked.push(JSON.parse(String(data))), "null"), "ext.call": "null", "ext.chat": "null", "ext.done": "null", "ext.keys": "null" };
  const app = await open("./main.tsx", { width: 400, height: 400, host: { params: { view: "@link", link: { url } }, handlers }, network: "live" });
  const asked = () => `It asked ${app.requests().map((r) => r.url).join(" ") || "nothing"}`;
  await app.waitUntil(() => linked.length > 0, { timeout: PATIENCE }).catch(() => {
    throw new Error(`${url} gave no answer in ${PATIENCE / 1000} s. ${asked()}`);
  });
  const card = linked[0]!.card;
  if (!card) throw new Error(`${url} gave no card. ${asked()}`);
  return card;
}

/** Draws `card` as a chat does, and waits until it shows each of `texts`. */
export async function draw(card: Card, ...texts: string[]): Promise<App> {
  const pictures = card.pictures ?? (card.picture ? [card.picture] : []);
  const params = { view: card.component, props: card.props, ...(pictures[0] ? { picture: pictures[0], pictures } : {}), look: { component: true } };
  const handlers = { "ext.size": "null", "ext.call": "null", "ext.chat": "null", "ext.keys": "null", "ext.done": "null" };
  const app = await open(`./${card.component}.tsx`, { width: 480, height: 480, host: { params: params as never, handlers }, network: {} });
  for (const text of texts) await app.waitFor(`text:${text}`);
  return app;
}

/** Whether `address` holds a picture, and not an empty file. */
export const isPicture = (address: string | undefined): boolean => /^data:image\/(png|jpeg|webp|gif);base64,.{100}/.test(address ?? "");
