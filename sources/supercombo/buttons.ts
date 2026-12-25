// The buttons of the games, as small pictures: a fist and a foot on a disc for the games of Capcom, letters on black discs for SNK's, and so on.
// They are drawn after the icons of the SuperCombo wiki, which are 25 pixels wide and blur on any screen of today. A card's component imports
// this file, so it names no site.

/** What a game's buttons look like. */
export type Family = "capcom" | "snk" | "avatar" | "soul" | "tekken" | "numbers" | "smash";

/** The family of a game, by its name or by what the wiki's pages of it start with. */
export const familyOf = (game: string): Family =>
  /^Tekken/.test(game)
    ? "tekken"
    : /^(Mortal Kombat|Thrill Kill)/.test(game)
      ? "numbers"
      : /^Soulcalibur/.test(game)
        ? "soul"
        : /^Avatar/.test(game)
          ? "avatar"
          : /^(Super Smash|SSB|Project\+)/.test(game)
            ? "smash"
            : /King of Fighters|Fatal Fury|^Garou|SVC Chaos|SvC Chaos|^Double Dragon|^Ninja Master|^Rage of|^Waku/i.test(game)
              ? "snk"
              : "capcom";

/** A picture of a button, `width` times as wide as it is tall. */
export type Art = { url: string; width: number };

const LIGHT = "#2f9be0";
const MEDIUM = "#e5a50a";
const HEAVY = "#de3b40";
const PLAIN = "#5b6270";
const INK = "#14161b";
const PAPER = "#ffffff";

/** The fist, seen from its front: four fingers, the thumb across them, and the wrist. */
const FIST =
  `<g transform="rotate(-14 24 24)" fill="${PAPER}" stroke="${INK}" stroke-width="2" stroke-linejoin="round">` +
  `<path d="M16 30h16v8a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2z"/>` +
  `<rect x="11" y="16" width="26" height="17" rx="5"/>` +
  `<rect x="11" y="10" width="6.5" height="15" rx="3.2"/><rect x="17.5" y="8" width="6.5" height="17" rx="3.2"/><rect x="24" y="8" width="6.5" height="17" rx="3.2"/><rect x="30.5" y="10" width="6.5" height="15" rx="3.2"/>` +
  `<rect x="11.5" y="23.5" width="19" height="7.5" rx="3.7"/></g>`;
/** The boot of a kick, its toe up at the left: the shaft, the foot, and the sole under it. */
const FOOT =
  `<g transform="rotate(24 24 24)" fill="${PAPER}" stroke="${INK}" stroke-width="2" stroke-linejoin="round">` +
  `<path d="M23.5 5H35.5V31H8.5C6 24.5 10 21.5 15.5 21 20 20.5 23.5 18.5 23.5 14Z"/>` +
  `<path d="M7.5 31H36.5V36.5H9.5Q7.5 36.5 7.5 34.5Z"/><path d="M23.5 10.5H35.5" fill="none"/></g>`;

/** Letters are paths, and not text: the picture then needs no font. Each stands in a box of 10 by 14. */
const LETTERS: Record<string, string> = {
  A: "M1 14 5 0 9 14M2.5 9.5H7.5",
  B: "M1.5 0V14H5.5A3.7 3.7 0 0 0 5.5 6.6H1.5M5.2 6.6A3.3 3.3 0 0 0 5.2 0H1.5",
  C: "M9 2.8A4.7 4.7 0 0 0 1 5V9A4.7 4.7 0 0 0 9 11.2",
  D: "M1.5 0V14H4.5A4.7 4.7 0 0 0 9 9.3V4.7A4.7 4.7 0 0 0 4.5 0Z",
  G: "M9 2.8A4.7 4.7 0 0 0 1 5V9A4.2 4.2 0 0 0 9 9.5V7.5H5.5",
  H: "M1.5 0V14M8.5 0V14M1.5 7H8.5",
  K: "M1.5 0V14M8.8 0 2 8.2M4 6 9 14",
  L: "M2 0V14H8.8",
  M: "M1 14V0L5 8 9 0V14",
  S: "M8.8 2.6C8 .6 6.5 0 5 0 2.8 0 1.3 1.4 1.3 3.4 1.3 7.8 8.8 6 8.8 10.6 8.8 12.7 7.2 14 5 14 3.2 14 1.7 13.2 1 11.3",
  X: "M1 0 9 14M9 0 1 14",
  Y: "M1 0 5 7.5V14M9 0 5 7.5",
  1: "M2.2 3 5.5 0V14M2.5 14H8.5",
  2: "M1.3 3.5C1.5 1.2 3 0 5 0 7.2 0 8.6 1.5 8.6 3.6 8.6 7 1.3 10 1.3 14H9",
  3: "M1.5 0H8.5L4.8 5.6C7.5 5.6 8.9 7.3 8.9 9.7 8.9 12.4 7.2 14 4.9 14 3 14 1.7 13.2 1 11.6",
  4: "M6.8 14V0L1 9.7H9.5",
};
/** A letter, its middle at `x`, `y`, `tall` units tall, with a dark line around it when it stands on a picture. */
const letter = (name: string, x: number, y: number, tall: number, colour: string, edge?: string): string => {
  const by = tall / 14;
  const line = (stroke: string, width: number) => `<path d="${LETTERS[name]}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<g transform="translate(${x - 5 * by} ${y - 7 * by}) scale(${by})">${edge ? line(edge, 6.5) : ""}${line(colour, 2.8)}</g>`;
};
const disc = (fill: string, x = 24): string => `<circle cx="${x}" cy="24" r="22" fill="${fill}" stroke="${INK}" stroke-width="2"/>`;

const STRENGTH: Record<string, string> = { L: LIGHT, M: MEDIUM, H: HEAVY };
const COLOURS: Partial<Record<Family, Record<string, string>>> = {
  snk: { A: "#ff5a62", B: "#ffd84a", C: "#4fd267", D: "#6fa3ff" },
  avatar: { A: "#4f86bd", B: "#cf9c33", C: "#d95b3b", D: "#3a9f9d" },
  smash: { A: "#2f9e58", B: "#d8363b" },
};

/** One fist or foot after another on discs that overlap, for two or three buttons together. */
const several = (what: string, colours: string[]): [string, number] => [colours.map((c, i) => `<g transform="translate(${i * 32} 0)">${disc(c)}${what}</g>`).join(""), 48 + 32 * (colours.length - 1)];

function drawing(family: Family, button: string): [body: string, width: number] | undefined {
  if (family === "tekken" || family === "numbers") {
    const lit = button.split("+");
    if (!lit.every((n) => /^[1-4]$/.test(n))) return undefined;
    // The four buttons of a pad as Tekken's own lists draw them: 1 and 2 above, 3 and 4 under, those to press lit.
    if (family === "tekken")
      return [
        [1, 2, 3, 4].map((n) => ((on) => `<circle cx="${n % 2 ? 13 : 35}" cy="${n < 3 ? 13 : 35}" r="9.5" fill="${on ? (n < 3 ? "#f08fb8" : "#4fc3c0") : "#3b414c"}" stroke="${INK}" stroke-width="2"/>`)(lit.includes(String(n)))).join(""),
        48,
      ];
    return [lit.map((n, i) => `<g transform="translate(${i * 40} 0)">${disc(PLAIN)}${letter(n, 24, 24, 23, PAPER)}</g>`).join(""), 48 + 40 * (lit.length - 1)];
  }
  if (family === "soul") return LETTERS[button] ? [`<rect x="3" y="3" width="42" height="42" rx="9" fill="${PAPER}" stroke="${INK}" stroke-width="3"/>${letter(button, 24, 24, 23, INK)}`, 48] : undefined;
  const limb = /^[LMH]?([PK])$/.exec(button)?.[1];
  if (limb) {
    const strength = button.length === 2 ? button[0]! : "";
    return [`${disc(STRENGTH[strength] ?? PLAIN)}${limb === "P" ? FIST : FOOT}${strength ? letter(strength, 9.6, 34.6, 18, PAPER, INK) : ""}`, 48];
  }
  const many = /^(PP|PPP|KK|KKK)$/.test(button);
  if (many) return several(button[0] === "P" ? FIST : FOOT, button.length === 2 ? [PLAIN, PLAIN] : [LIGHT, MEDIUM, HEAVY]);
  if (!LETTERS[button]) return undefined;
  const own = COLOURS[family]?.[button];
  if (family === "snk" && own) return [`<circle cx="24" cy="24" r="22" fill="#0c0d10" stroke="#6b7280" stroke-width="2"/>${letter(button, 24, 24, 23, own)}`, 48];
  return [`${disc(own ?? STRENGTH[button] ?? PLAIN)}${letter(button, 24, 24, 23, PAPER)}`, 48];
}

const made = new Map<string, Art | undefined>();
/** The picture of a button in a game's style; none for one that the games draw no icon for. */
export function artOf(family: Family, button: string): Art | undefined {
  const key = `${family}/${button}`;
  if (made.has(key)) return made.get(key);
  const drawn = drawing(family, button);
  const art = drawn && {
    url: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${drawn[1]}" height="48" viewBox="0 0 ${drawn[1]} 48">${drawn[0]}</svg>`)}`,
    width: drawn[1] / 48,
  };
  made.set(key, art);
  return art;
}
