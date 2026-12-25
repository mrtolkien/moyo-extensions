// What a card of a GitHub repository draws, and the words that it writes from it. The card's components import this file, so it
// names no host and fetches nothing.

/** The values that the card draws: what GitHub answered when the link was written. */
export type Repo = {
  owner: string;
  name: string;
  about?: string;
  stars: number;
  /** The SPDX name of its license ("MIT"), "custom" for a license that GitHub does not know, or none. */
  license?: string;
  release?: { tag: string; on: string };
  /** The language of most of its code. */
  language?: string;
  archived?: boolean;
  /** The owner is a person: GitHub draws a person in a circle, and an organization in a square. */
  person?: boolean;
  /** The first picture is the project's own logo, from its README, and not its owner's picture. */
  logo?: boolean;
  /** Which of the card's pictures is the banner, when it has one. */
  banner?: number;
};

/** A count as GitHub writes it: `950`, `1.2k`, `93.8k`, `252k`, `1.1m`. */
export function countWords(n: number): string {
  if (n < 1000) return String(n);
  const [by, unit] = n < 999_500 ? [1000, "k"] : [1_000_000, "m"];
  const value = n / by;
  return `${value >= 99.95 ? Math.round(value) : value.toFixed(1).replace(/\.0$/, "")}${unit}`;
}

/** The colours that GitHub gives the languages (github-linguist, read on 2026-12-25). */
const COLOURS: Record<string, string> = {
  "TypeScript": "#3178c6", "JavaScript": "#f1e05a", "Python": "#3572A5", "Rust": "#dea584", "Go": "#00ADD8", "C": "#555555", "C++": "#f34b7d",
  "C#": "#7355dd", "Java": "#b07219", "Kotlin": "#A97BFF", "Swift": "#F05138", "Ruby": "#701516", "PHP": "#4F5D95", "Shell": "#89e051",
  "HTML": "#e34c26", "CSS": "#663399", "SCSS": "#c6538c", "Vue": "#41b883", "Svelte": "#ff3e00", "Astro": "#ff5a03", "Dart": "#00B4AB",
  "Elixir": "#8847B9", "Erlang": "#B83998", "Haskell": "#5e5086", "OCaml": "#ef7a08", "Scala": "#c22d40", "Clojure": "#db5855", "Lua": "#000080",
  "Zig": "#ec915c", "Nim": "#ffc200", "Julia": "#a270ba", "R": "#198CE7", "Perl": "#0298c3", "Nix": "#7e7eff", "Dockerfile": "#384d54",
  "Makefile": "#427819", "CMake": "#DA3434", "Assembly": "#6E4C13", "PowerShell": "#012456", "Batchfile": "#C1F12E", "Jupyter Notebook": "#DA5B0B",
  "Objective-C": "#438eff", "Objective-C++": "#6866fb", "TeX": "#3D6117", "MDX": "#fcb32c", "CoffeeScript": "#244776", "Handlebars": "#f7931e",
  "Solidity": "#AA6746", "HCL": "#844FBA", "Nushell": "#4E9906", "Cuda": "#3A4E3A", "Fortran": "#4d41b1", "F#": "#b845fc", "Gleam": "#ffaff3",
  "Elm": "#60B5CC", "Roff": "#ecdebe", "Starlark": "#76d275", "GDScript": "#355570", "GLSL": "#5686a5", "HLSL": "#aace60", "Emacs Lisp": "#c065db",
  "Just": "#384d54", "Less": "#1d365d", "Markdown": "#083fa1", "Typst": "#239dad",
};

/** The colour of a language, moved towards the middle where a dark or a light card would hide it, and a grey for the others. */
export function languageColour(name: string, dark: boolean): string {
  const hex = COLOURS[name];
  if (!hex) return "#8b8fa3";
  const rgb = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const light = (0.299 * rgb[0]! + 0.587 * rgb[1]! + 0.114 * rgb[2]!) / 255;
  const [to, by] = dark && light < 0.4 ? [255, 0.4 - light] : !dark && light > 0.72 ? [0, light - 0.55] : [0, 0];
  return `#${rgb.map((v) => Math.round(v + (to - v) * by).toString(16).padStart(2, "0")).join("")}`;
}
