// On the real wiki, with no saved answer: it fails when the site changes. `nsh test live.test.tsx`.
// The extension makes no card of a link: its cards come from the pane, so the test goes that way.
import { expect, open, test } from "nsh/test";
import { isPicture } from "./live.fixture";
import type { CardProps } from "./moves";

/** A live page is large, and a character's pictures come after it. */
const PATIENCE = { timeout: 20_000 };

type Shared = { title: string; text: string; facts: { name: string; value: string }[]; links: { text: string; url: string }[]; pictures?: string[]; component: string; props: CardProps };

/** The pane, on a host that last showed `who` of `game` and keeps nothing else. */
async function pane(game: string, who: string) {
  const cards: Shared[] = [];
  const records = new Map<string, unknown>([["state/last", { game, who: { [game]: who } }]]);
  const handlers = {
    "ext.call": (data: unknown) => {
      const call = JSON.parse(String(data)) as { kind: string; collection?: string; key?: string; value?: unknown };
      const key = `${call.collection}/${call.key}`;
      if (call.kind === "get") return JSON.stringify(records.get(key) ?? null);
      if (call.kind === "put") records.set(key, call.value);
      if (call.kind === "list") return "[]";
      return "null";
    },
    "ext.card": (data: unknown) => (cards.push(JSON.parse(String(data)) as Shared), "null"),
    "ext.chat": JSON.stringify("Ben"),
    "ext.done": "null",
    "ext.keys": "null",
    "ext.open": "null",
  };
  const app = await open("./main.tsx", { width: 400, height: 900, host: { handlers }, network: "live" });
  return { app, cards, records };
}

test("a_move_gives_a_card_with_its_numbers_its_pictures_and_its_portrait", async () => {
  const { app, cards } = await pane("sf6", "Ryu");
  await app.waitFor("text:Crouching Medium Kick", PATIENCE);
  await app.press("text:Crouching Medium Kick");
  await app.waitFor("text:Share with Ben", PATIENCE);
  await app.press("text:Share with Ben");
  await app.waitUntil(() => cards.length > 0, PATIENCE);
  const card = cards[0]!;
  expect([card.title, card.text, card.component]).toEqual(["Ryu: Crouching Medium Kick", "Street Fighter 6 · 2MK", "move"]);
  expect(card.facts.map((f) => f.name)).toEqual(["Startup", "On hit", "On block", "Damage"]);
  expect(card.facts.every((f) => /\d/.test(f.value))).toBe(true);
  expect(card.links.at(-1)!.url).toBe("https://wiki.supercombo.gg/w/Street_Fighter_6/Ryu");
  expect(card.props.media?.map((m) => m.is)).toEqual(["move", "boxes"]);
  expect([card.props.face !== undefined, card.props.logo !== undefined]).toEqual([true, true]);
  expect((card.pictures ?? []).map(isPicture)).toEqual([true, true, true, true]);
  const drawn = await open("./card.tsx", { width: 480, height: 480, host: { params: { props: card.props, pictures: card.pictures ?? [] } as never, handlers: { "ext.size": "null" } }, network: {} });
  for (const text of ["2MK", "Crouching Medium Kick", "Startup"]) await drawn.waitFor(`text:${text}`);
});

// The other families of the wiki's templates: a game whose boxes hold their tables, one with a box for each distance, and one whose
// overview page gives the pictures.
for (const [game, who, move] of [["kof97", "Terry", "Grasping Upper"], ["sf33s", "Ryu", "Close LP"], ["scvi", "Mitsurugi", "Double Binder"]] as const)
  test(`an_older_game_gives_its_characters_and_moves_${game}`, async () => {
    const { app, records } = await pane(game, who);
    await app.waitFor("text:Updated just now", PATIENCE);
    await app.waitFor(`text:${move}`, PATIENCE);
    // "44 moves": a page that the extension reads in part gives far fewer.
    expect(Number(app.texts().map((t) => /^(\d+) moves$/.exec(t)?.[1]).find(Boolean))).toBeGreaterThan(30);
    await app.waitUntil(() => records.has(`state/fighters.${game}`), PATIENCE);
    expect((records.get(`state/fighters.${game}`) as { name: string }[]).length).toBeGreaterThan(10);
  });
