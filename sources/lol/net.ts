// Every request of the extension. A network that loses a new connection never says so, and a link's card has 10 seconds in
// all: a request that has no answer after `FIRST` milliseconds is asked again, once.

/** How long the first try may take, and the second one. */
const FIRST = 3500;
const SECOND = 5000;

/** The page or the host answered, with no success: another try would say the same. */
export class Refused extends Error {}

/** The answer at `url`, read by `read`: the body counts in the time too. */
export async function get<T>(url: string, read: (answer: Response) => Promise<T>, init: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<T> {
  const once = async (patience: number) => {
    const answer = await fetch(url, { ...init, signal: AbortSignal.timeout(patience) });
    if (!answer.ok) throw new Refused(`${answer.status} from ${url}`);
    return read(answer);
  };
  try {
    return await once(FIRST);
  } catch (error) {
    if (error instanceof Refused) throw error;
    return once(SECOND);
  }
}

export const text = (url: string): Promise<string> => get(url, (answer) => answer.text());
export const json = <T>(url: string): Promise<T> => get(url, async (answer) => (await answer.json()) as T);
