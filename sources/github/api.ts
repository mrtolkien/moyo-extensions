// What GitHub reads: the repositories that the person added (the collection `repos`, one record each, on every device of the
// account), and for each one its open pull requests and its last commit from GitHub's API, with the token that Moyo keeps
// sealed. The latest answer of each is kept (`state`), so the view opens on it with no network.
import { records, secret } from "moyo/kit";

const API = "https://api.github.com";

/** A repository that the person added: `owner/name`. */
export type Added = { name: string; added: number };

/** An open pull request. */
export type Pull = { number: number; title: string; by: string; url: string };

/** What was fetched last of a repository. */
export type Fetched = { updated: number; pulls: Pull[]; commit: { message: string; by: string; at: string } | null };

const repos = records<Added>("repos");
const state = records<Fetched>("state");

/** Whether `text` names a repository: `owner/name`. */
export const isRepo = (text: string): boolean => /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(text.trim());

/** The repositories added on any device of the account, by name. */
export const added = (): Promise<Added[]> => repos.list().then((list) => list.map((r) => r.value).sort((a, b) => a.name.localeCompare(b.name)));

/** Adds a repository, for every device of the account. */
export const add = (name: string): Promise<void> => repos.put(name.trim(), { name: name.trim(), added: Date.now() });

/** Takes a repository away. */
export const remove = (name: string): Promise<void> => repos.remove(name).then(() => state.remove(name));

/** The token, when the person typed one in the extension's settings. */
export const token = (): Promise<string | undefined> => secret("token");

/** What was fetched last of `name`. */
export const kept = (name: string): Promise<Fetched | undefined> => state.get(name).catch(() => undefined);

async function get<T>(path: string, auth: string): Promise<T> {
  const answer = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${auth}`, Accept: "application/vnd.github+json" } });
  if (!answer.ok) throw new Error(`GitHub answered ${answer.status}`);
  return (await answer.json()) as T;
}

/** The open pull requests and the last commit of `name`, now: kept, and given. */
export async function fetchRepo(name: string, auth: string): Promise<Fetched> {
  type ApiPull = { number: number; title: string; html_url: string; user?: { login?: string } };
  type ApiCommit = { commit: { message: string; author?: { name?: string; date?: string } } };
  const [pulls, commits] = await Promise.all([get<ApiPull[]>(`/repos/${name}/pulls?state=open&per_page=5`, auth), get<ApiCommit[]>(`/repos/${name}/commits?per_page=1`, auth)]);
  const last = commits[0];
  const fetched: Fetched = {
    updated: Date.now(),
    pulls: pulls.map((p) => ({ number: p.number, title: p.title.slice(0, 200), by: p.user?.login ?? "", url: p.html_url })),
    commit: last ? { message: last.commit.message.split("\n")[0]!.slice(0, 200), by: last.commit.author?.name ?? "", at: last.commit.author?.date ?? "" } : null,
  };
  await state.put(name, fetched);
  return fetched;
}
