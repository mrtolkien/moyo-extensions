// The marks that a person puts on the board while they study a game: an arrow between two squares, a mark on one square,
// and a letter, in the four colours of the site's own board (`theme.ts`). A square is a number from 0 (a1) to 63 (h8), as in `chess.ts`.

import { type Ink, INKS } from "./theme";

export type Mark = { at: number; ink?: Ink } & ({ kind: "arrow"; to: number } | { kind: "circle" | "square" } | { kind: "label"; text: string });

/** What a press on the board puts, but for the pieces' own moves. */
export type MarkTool = "arrow" | "circle" | "square" | "label";

/** The marks after `tool` is used at `at` (to `to`, for an arrow): the same mark in the same colour goes, one in another colour changes to it. A letter takes the next free. */
export function marked(marks: readonly Mark[], tool: MarkTool, at: number, ink: Ink, to = at): Mark[] {
  if (tool === "arrow" && to === at) return [...marks];
  const here = marks.find((m) => m.at === at && (tool === "arrow" ? m.kind === "arrow" && m.to === to : tool === "label" ? m.kind === "label" : m.kind === "circle" || m.kind === "square"));
  const rest = marks.filter((m) => m !== here);
  if (here && here.kind === tool && (here.ink ?? INKS[0]) === ink) return rest;
  // The site's first colour is a mark's when its record names none.
  const own = ink === INKS[0] ? {} : { ink };
  if (tool === "arrow") return [...rest, { at, to, kind: "arrow", ...own }];
  if (tool !== "label") return [...rest, { at, kind: tool, ...own }];
  const used = new Set(marks.flatMap((m) => (m.kind === "label" ? [m.text] : [])));
  const text = here?.kind === "label" ? here.text : ([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].find((l) => !used.has(l)) ?? "?");
  return [...rest, { at, kind: "label", text, ...own }];
}

/** What turned `before` into `now`, as a change of any other list of marks: the marks put and taken away here, and nothing else. Made twice, it gives the same list. */
export function changeOf(before: readonly Mark[], now: readonly Mark[]): (marks: readonly Mark[]) => Mark[] {
  const nameOf = (m: Mark) => `${m.kind} ${m.at} ${m.kind === "arrow" ? m.to : ""}`;
  const put = now.filter((m) => !before.includes(m));
  const gone = new Set([...before.filter((m) => !now.includes(m)), ...put].map(nameOf));
  return (marks) => [...marks.filter((m) => !gone.has(nameOf(m))), ...put];
}
