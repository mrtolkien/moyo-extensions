// Data Dragon, Riot's own public files (https://ddragon.leagueoflegends.com): the names of the champions and the items, and their
// pictures. The lists change with a patch, every two weeks, so they are kept on the person's devices for a day.
import { records } from "moyo/kit";
import { json } from "./net";

const HOST = "https://ddragon.leagueoflegends.com";

/** A champion: its key in the names of Riot's files, its number, its name, its title and its classes. */
export type Named = { key: string; id: number; name: string; title: string; roles: string[] };
type Champions = { version: string; at: number; list: Named[] };
type Items = { version: string; at: number; list: { id: number; name: string; gold: number }[] };

const DAY = 86_400_000;
const versions = () => json<string[]>(`${HOST}/api/versions.json`).then((all) => all[0]!);

let champions: Promise<Champions> | undefined;
let items: Promise<Items> | undefined;

/** What is kept under `key` when it is of today, else what `fetch` gives, else what is kept from before. */
async function daily<T extends { at: number }>(key: string, fetch: () => Promise<T>): Promise<T> {
  const store = records("state");
  const kept = (await store.get(key).catch(() => undefined)) as T | undefined;
  if (kept && Date.now() - kept.at < DAY) return kept;
  try {
    const now = await fetch();
    void store.put(key, now as never).catch(() => undefined);
    return now;
  } catch (error) {
    if (kept) return kept;
    throw error;
  }
}

/** A promise that is forgotten when it fails, so that the next call asks again. */
const once = <T>(made: Promise<T>, forget: () => void): Promise<T> => (made.catch(forget), made);

/** Every champion of the game. */
export const fetchChampions = (): Promise<Champions> =>
  (champions ??= once(
    daily("champions", async () => {
      const version = await versions();
      const { data } = await json<{ data: Record<string, { id: string; key: string; name: string; title: string; tags: string[] }> }>(`${HOST}/cdn/${version}/data/en_US/champion.json`);
      return { version, at: Date.now(), list: Object.values(data).map((c) => ({ key: c.id, id: Number(c.key), name: c.name, title: c.title, roles: c.tags })) };
    }),
    () => (champions = undefined),
  ));

/** The items that the shop of Summoner's Rift sells, each name once. */
export const fetchItems = (): Promise<Items> =>
  (items ??= once(
    daily("items", async () => {
      const version = await versions();
      const { data } = await json<{ data: Record<string, { name: string; gold: { purchasable: boolean; total: number }; maps: Record<string, boolean>; inStore?: boolean; requiredAlly?: string }> }>(`${HOST}/cdn/${version}/data/en_US/item.json`);
      const sold = new Map<string, Items["list"][number]>();
      for (const [id, item] of Object.entries(data)) {
        // The numbers of five digits and more are copies for other modes.
        if (item.maps["11"] && item.gold.purchasable && item.inStore !== false && !item.requiredAlly && Number(id) < 10_000 && !sold.has(item.name)) sold.set(item.name, { id: Number(id), name: item.name, gold: item.gold.total });
      }
      return { version, at: Date.now(), list: [...sold.values()] };
    }),
    () => (items = undefined),
  ));

/** A name without its signs, spaces and capitals: "Kai'Sa" and "kaisa" are one. "Nunu & Willump" is also "nunu". */
export const bare = (name: string): string => name.toLowerCase().replace(/ & .*/, "").replace(/[^a-z0-9]/g, "");

/** The champion of a name, of a number, or of a short name in an address: Riot's files call Wukong "MonkeyKing". */
export function championOf(list: readonly Named[], given: string | number): Named | undefined {
  if (typeof given === "number") return list.find((c) => c.id === given);
  const name = bare(given);
  return list.find((c) => bare(c.name) === name) ?? list.find((c) => bare(c.key) === name);
}

export const squareOf = (version: string, key: string): string => `${HOST}/cdn/${version}/img/champion/${key}.png`;
/** The tall painting of a champion, 308 by 560 pixels, a JPEG of about 50 KB. */
export const paintingOf = (key: string): string => `${HOST}/cdn/img/champion/loading/${key}_0.jpg`;
export const itemOf = (version: string, id: number): string => `${HOST}/cdn/${version}/img/item/${id}.png`;
export const faceOf = (version: string, icon: string): string => `${HOST}/cdn/${version}/img/profileicon/${icon}.png`;
