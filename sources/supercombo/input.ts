// Numpad notation read into its parts: directions, buttons, and the words around them. `236HP` is three directions and a button,
// `[4]6P~P` a held back, a forward, a punch, then a punch. The drawn input, its spoken words and the search all read these parts.

export type Part =
  | { is: "way"; way: number; held: boolean }
  | { is: "button"; button: string; held: boolean }
  /** A follow-up: what comes after the move before it. */
  | { is: "then" }
  /** Another input of the same move. */
  | { is: "or" }
  /** Words that the wiki adds: `j.`, `(CA)`, `360`. */
  | { is: "word"; word: string };

/** The parts of an input, in its order. */
export function partsOf(input: string): Part[] {
  const parts: Part[] = [];
  let left = input.trim();
  let held = false;
  while (left !== "") {
    const take = (pattern: RegExp) => {
      const found = pattern.exec(left);
      if (found) left = left.slice(found[0].length);
      return found;
    };
    let found: RegExpExecArray | null;
    if (take(/^\s*[~>]\s*/)) parts.push({ is: "then" });
    else if (take(/^\s+or\s+/) || take(/^\//)) parts.push({ is: "or" });
    else if (take(/^[\s+]+/)) continue;
    // Pokkén's `]A[` lets a held button go, and Marvel vs. Capcom 2's A1 and A2 are its assists: neither is a plain A.
    else if ((found = take(/^\][A-Z]+\[/) ?? take(/^A[12](?!\d)/))) parts.push({ is: "word", word: found[0] });
    else if (take(/^[[{]/)) held = true;
    else if (take(/^[\]}]/)) held = false;
    else if ((found = take(/^\([^)]*\)/))) parts.push({ is: "word", word: found[0] });
    else if ((found = take(/^(720|360)/))) parts.push({ is: "word", word: `${found[0]}°` });
    else if ((found = take(/^[1-9]/))) parts.push({ is: "way", way: Number(found[0]), held });
    else if ((found = take(/^[LMH][PK](?![a-z])/) ?? take(/^(PPP|PP|P|KKK|KK|K)(?![a-z])/) ?? take(/^[A-DLMHSX](?![A-Za-z])/) ?? take(/^[A-DLMHSX](?=[A-DLMHSX+~>]*$)/))) parts.push({ is: "button", button: found[0], held });
    else if ((found = take(/^[A-Za-z]+\.?/) ?? take(/^./))) parts.push({ is: "word", word: found[0] });
  }
  return parts;
}

/** Letters for directions, by what they are in numpad notation. */
const LETTER_WAYS: Record<string, number> = { u: 8, uf: 9, f: 6, df: 3, d: 2, db: 1, b: 4, ub: 7, bf: 46, dbf: 246, dd: 22, du: 28, ff: 66, bb: 44, fb: 64 };

/** The parts of an input of Tekken or Mortal Kombat, which name directions with letters and buttons with numbers: `d/f+1,2`, `BF2`, `112`. `DF` is one diagonal in Tekken, and down, then forward in Mortal Kombat (`apart`). */
export function partsOfNumbers(input: string, apart = false): Part[] {
  const parts: Part[] = [];
  // Tekken writes a direction that is held as a capital; Mortal Kombat writes each one so.
  const small = /(?:^|[^A-Za-z])[udfb]/.test(input);
  let left = input.trim();
  while (left !== "") {
    const button = /^[1-4](?:\+[1-4])*/.exec(left)?.[0];
    const way = /^(?:[uU]\+[fbFB]|[udUD]\/?[fbFB]|[A-Za-z]+)(?![A-Za-z])/.exec(left)?.[0];
    const letters = way?.replace(/[/+]/, "").toLowerCase() ?? "";
    const ways = apart && /^d[bf]$/.test(letters) ? (letters === "db" ? 24 : 26) : LETTER_WAYS[letters];
    const gap = /^[\s,+]+/.exec(left)?.[0];
    if (button) parts.push({ is: "button", button, held: false });
    else if (ways) for (const w of String(ways)) parts.push({ is: "way", way: Number(w), held: small && way === way!.toUpperCase() });
    else if (!gap) return [...parts, { is: "word", word: left }];
    left = left.slice((button ?? way ?? gap)!.length);
  }
  return parts;
}

/** The parts of an input of Soulcalibur, whose four buttons are A, B, K and G: `KK` is one kick, then another. */
export function partsOfSoul(input: string): Part[] {
  const parts: Part[] = [];
  for (const c of input) {
    if (/[1-9]/.test(c)) parts.push({ is: "way", way: Number(c), held: false });
    else if (/[ABKG]/.test(c)) parts.push({ is: "button", button: c, held: false });
    else if (c === "/") parts.push({ is: "or" });
    else if (!/[\s+]/.test(c)) parts.push({ is: "word", word: c });
  }
  return parts;
}

const MOTIONS: [RegExp, string][] = [
  [/^236236/, "double quarter circle forward"],
  [/^214214/, "double quarter circle back"],
  [/^41236/, "half circle forward"],
  [/^63214/, "half circle back"],
  [/^236/, "quarter circle forward"],
  [/^214/, "quarter circle back"],
  [/^623/, "dragon punch"],
  [/^421/, "reverse dragon punch"],
  [/^22/, "down down"],
  [/^66/, "forward forward"],
];
const WAYS = ["", "down back", "down", "down forward", "back", "neutral", "forward", "up back", "up", "up forward"];
const BUTTONS: Record<string, string> = { LP: "light punch", MP: "medium punch", HP: "heavy punch", LK: "light kick", MK: "medium kick", HK: "heavy kick", P: "punch", K: "kick", PP: "two punches", KK: "two kicks", PPP: "three punches", KKK: "three kicks" };

/** An input as words, for a screen reader: `236HP` is "quarter circle forward, heavy punch". */
export function spokenInput(input: string, parts: Part[] = partsOf(input)): string {
  const words: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    if (part.is === "way") {
      let ways = "";
      for (let j = i; parts[j]?.is === "way" && !(parts[j] as { held: boolean }).held; j++) ways += (parts[j] as { way: number }).way;
      const motion = MOTIONS.find(([pattern]) => pattern.test(ways));
      if (motion) {
        words.push(motion[1]);
        i += motion[0].exec(ways)![0].length - 1;
      } else if (part.way !== 5) words.push(`${part.held ? "hold " : ""}${WAYS[part.way]}`);
    } else if (part.is === "button") words.push(`${part.held ? "hold " : ""}${BUTTONS[part.button] ?? part.button}`);
    else if (part.is === "then") words.push("then");
    else if (part.is === "or") words.push("or");
    else words.push(/^j\.?$/i.test(part.word) ? "in the air" : part.word.replace(/[()]/g, ""));
  }
  return words.join(", ");
}
