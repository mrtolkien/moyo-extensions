// The search of a character's moves. It takes numpad notation (`236HP`, `2mk`), the short names of motions and stances in any case
// (`qcf`, `QCF+HP`, `dp`, `cr.mk`), whole words ("quarter circle forward heavy punch"), and a move's own name ("hadoken", "sa2").
// What the person types is read as an input and as words at once: a move that either one finds shows, the closest first.
import { type Move, numbersButtons } from "./moves";

/** The words of an input, longest first, and what each is in numpad notation. A list gives each reading of a word still being typed. */
const WORDS: [RegExp, string | string[]][] = [
  // Motions.
  [/^(2 ?x?|double |d)(qcf|quarter circle forward)/, "236236"],
  [/^(2 ?x?|double |d)(qcb|quarter circle back(ward)?)/, "214214"],
  [/^(qcf|quarter circle forward) ?x ?2/, "236236"],
  [/^(qcb|quarter circle back(ward)?) ?x ?2/, "214214"],
  [/^(2 ?x?|double )(hcf|half circle forward)/, "4123641236"],
  [/^(2 ?x?|double )(hcb|half circle back(ward)?)/, "6321463214"],
  [/^(hcf|half circle forward|41236) ?x ?2/, "4123641236"],
  [/^(hcb|half circle back(ward)?|63214) ?x ?2/, "6321463214"],
  [/^236 ?x ?2/, "236236"],
  [/^214 ?x ?2/, "214214"],
  [/^(qcf|quarter circle forward)/, "236"],
  [/^(qcb|quarter circle back(ward)?)/, "214"],
  [/^(hcf|half circle forward)/, "41236"],
  [/^(hcb|half circle back(ward)?)/, "63214"],
  [/^(rdp|reverse (dp|dragon punch))/, "421"],
  [/^(dp|srk|dragon punch)/, "623"],
  [/^(double (360|spd|full circle)|2 ?x ?360|360 ?x ?2|720)/, "720"],
  [/^(360|spd|full circle)/, "360"],
  [/^(dd|down down)/, "22"],
  [/^(charge )?(bf|back[, ]+forward)/, "46"],
  [/^(charge )?(du|down[, ]+up)/, "28"],
  // A motion half typed: both ways that it can go on, so that the list does not empty between two letters.
  [/^(qc|quarter( c[a-z]*)?( (f|fo|for|b|ba|bac)[a-z]*)?)$/, ["236", "214"]],
  [/^(hc|half( c[a-z]*)?( (f|fo|for|b|ba|bac)[a-z]*)?)$/, ["41236", "63214"]],
  // Buttons.
  [/^(light|jab) ?(punch|p)?(?![a-z])/, "LP"],
  [/^(light|short) ?(kick|k)(?![a-z])/, "LK"],
  [/^short(?![a-z])/, "LK"],
  [/^(medium|med|middle) ?(punch|p)(?![a-z])/, "MP"],
  [/^strong(?![a-z])/, "MP"],
  [/^(medium|med|middle) ?(kick|k)(?![a-z])/, "MK"],
  [/^(heavy|hard) ?(punch|p)(?![a-z])/, "HP"],
  [/^fierce(?![a-z])/, "HP"],
  [/^(heavy|hard) ?(kick|k)(?![a-z])/, "HK"],
  [/^(roundhouse|rh)(?![a-z])/, "HK"],
  [/^([lmh])([pk])/, "$1$2"],
  [/^(ppp|3 ?p(unches)?)(?![a-z])/, "PPP"],
  [/^(kkk|3 ?k(icks)?)(?![a-z])/, "KKK"],
  [/^(pp|2 ?punches)(?![a-z])/, "PP"],
  [/^(kk|2 ?kicks)(?![a-z])/, "KK"],
  [/^(punch|p)(?![a-z])/, "P"],
  [/^(kick|k)(?![a-z])/, "K"],
  // Stances. `s` marks one: a crouching button is `2MK`, never the 2 that starts `236`. `v` is close to the opponent, `w` far from them.
  [/^(close|cl)(?=[ .+]|\d|[lmh]?[pk]|$)[ .+]*/, "v"],
  [/^(far|fr)(?=[ .+]|\d|[lmh]?[pk]|$)[ .+]*/, "w"],
  [/^(crouching|crouch|cr|c(?!$))(?=[ .+]|[lmh]?[pk]|$)[ .]*/, "s2"],
  [/^(standing|stand|st|s(?!$))(?=[ .+]|[lmh]?[pk]|$)[ .]*/, "s5"],
  [/^(neutral jump|jumping|jump|nj|j|air)(?=[ .+]|\d|[lmh]?[pk]|[a-dlmhs]{1,2}$|$)[ .]*/, "j"],
  // Directions.
  [/^(down[ -]?forward|df)(?![a-z])/, "3"],
  [/^(down[ -]?back|db)(?![a-z])/, "1"],
  [/^(up[ -]?forward|uf)(?![a-z])/, "9"],
  [/^(up[ -]?back|ub)(?![a-z])/, "7"],
  [/^(down|d(?!$))(?=[ .+,~\]]|[lmh]?[pk]|$)/, "s2"],
  [/^(forward|fwd|towards?|f)(?=[ .+,~\]]|[lmh]?[pk]|$)/, "6"],
  [/^(backward|back|b)(?=[ .+,~\]]|[lmh]?[pk]|$)/, "4"],
  [/^(neutral|n)(?=[ .+,~]|[lmh]?[pk]|$)/, "s5"],
  [/^(up|u)(?=[ .+,~\]]|[lmh]?[pk]|$)/, "8"],
  [/^[1-9]/, "$0"],
  // A held button or a charge is found with its plain input: `46P` finds `[4]6P`.
  [/^(hold|held|charge)(?![a-z])/, ""],
  [/^[[\]{}]/, ""],
  // What comes between two moves.
  [/^ *(~|>|,|→|xx|then(?![a-z])) */, "~"],
  [/^[ .+-]+/, ""],
];

/** The most readings of one text: a letter may be a button or a direction, and each reads both ways. */
const MOST_READINGS = 24;

/**
 * What a text reads as in numpad notation, each of its readings, or none when a part of it is no input. A single letter is a
 * direction or a stance in one game (`b` is back) and a button in another (`B` of The King of Fighters): it gives both readings.
 */
export function readInput(text: string): string[] {
  const whole = text
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    // "cr.forward" is the old name of a medium kick, where "forward" alone is the direction.
    .replace(/\b(crouch(?:ing)?|cr|c|stand(?:ing)?|st|s|jump(?:ing)?|j|close|cl|far)[ .]+forward\b/, "$1.mk");
  if (whole === "") return [];
  const done = new Set<string>();
  const known = new Map<string, true>();
  // `od` and `ex` make the button after them a double one, or stand for either double button on their own.
  const walk = (left: string, so: string, od: boolean): void => {
    const here = `${left}|${so}|${od}`;
    if (known.has(here) || done.size >= MOST_READINGS || known.size > 600) return;
    known.set(here, true);
    if (left === "") {
      const ends = !od ? [so] : /(?<![LMHPK])[PK]$/.test(so) ? [so + so.slice(-1)] : /[PK]$/.test(so) ? [so] : [`${so}PP`, `${so}KK`];
      for (const end of ends) if (end !== "" && end !== "~") done.add(end);
      return;
    }
    const doubled = /^(od|ex|overdrive)(?![a-z])[ .+-]*/.exec(left);
    if (doubled) return walk(left.slice(doubled[0].length), so, true);
    // The 3 of `623p` is a direction, that of "3p" three punches: both are read.
    if (/^3[pk](?![a-z])/.test(left)) walk(left.slice(1), `${so}3`, od);
    for (const [pattern, to] of WORDS) {
      const found = pattern.exec(left);
      if (!found || found[0] === "") continue;
      const ends = Array.isArray(to) ? to : [to.replace("$0", found[0]).replace("$1", found[1]?.toUpperCase() ?? "").replace("$2", found[2]?.toUpperCase() ?? "")];
      for (const end of ends) walk(left.slice(found[0].length), so + end, od);
      break;
    }
    // A button that is a letter of its own: `A` to `D`, `S`, `X`, or a strength with no punch or kick after it (`5L`).
    const letter = /^[a-ehlmsx](?![pk]|[a-z]{2})/.exec(left);
    if (letter) walk(left.slice(1), so + letter[0].toUpperCase(), od);
  };
  walk(whole, "", false);
  return [...new Set([...done].flatMap(formsOf))];
}

/** The other ways to write a reading: `4~6P` is the motion `46P`, `2362P` takes two punches, and a combo may leave out its 5s. */
function formsOf(reading: string): string[] {
  // The 2 of `28K` is a direction, whether it was typed as a number or as "d".
  const forms = [reading.replace(/^([vw])(?=[A-Z])/, "$15").replace(/s(?=\d\d)/g, "")];
  // A mark between two directions, with no button before it, parts nothing.
  const joined = forms[0]!.replace(/(^|~)([^~A-Z]+)(?:~([^~A-Z]*))*~?(?=[^~]*[A-Z])/g, (all, mark: string) => mark + all.slice(mark.length).replace(/~/g, "")).replace(/(?<=\d)s(?=\d)|(?<=^s?\d)s(?=\d)/g, "");
  if (joined !== forms[0]) forms.push(joined.replace(/^s(?=\d\d)/, ""));
  for (const form of [...forms]) {
    const two = /^(.*(?:236|214|623|421|41236|63214|46|28|22|360|720))([23])([PK])$/.exec(form);
    if (two) forms.push(two[1]! + two[3]!.repeat(Number(two[2])));
    if (form.includes("~")) forms.push(noFives(form));
  }
  return forms;
}
const noFives = (chain: string): string => chain.replace(/(^|~)s?5(?=[A-Z])/g, "$1");

/** A text with only its letters and digits, for a notation that a game has of its own: `U+F+1,1`, `236atk`, `st.HP`. */
const rawOf = (text: string): string => text.toLowerCase().replace(/[^a-z0-9~>]+/g, "").replace(/>/g, "~");

/** Each input that a text in brackets offers: `(1_b+1),2` is `1,2` and `b+1,2`. */
function choices(input: string): string[] {
  const group = /\(([^()]*(?:_| or )[^()]*)\)/.exec(input);
  if (!group) return [input];
  return group[1]!.split(/_| or /).flatMap((one) => choices(input.slice(0, group.index) + one.trim() + input.slice(group.index + group[0].length))).slice(0, 12);
}

/** What a person types for a game whose buttons are numbers, as its pages write it: "down 4" is `d4`, "back forward 2" `bf2`. */
const lettersOf = (text: string): string =>
  text
    .toLowerCase()
    .replace(/\b(down|crouch(ing)?|cr)\b/g, "d")
    .replace(/\bback(ward)?\b/g, "b")
    .replace(/\b(forward|fwd|towards?)\b/g, "f")
    .replace(/\bup\b/g, "u")
    .replace(/\b(jump(ing)?)\b/g, "j")
    .replace(/\b(stand(ing)?|st)\b/g, "s");

const keys = new Map<string, string[]>();

/** A move's input as each plain text that the search compares, in numpad notation: no brackets, no added words, one for each side of an "or". */
export function keysOf(input: string): string[] {
  const had = keys.get(input);
  if (had) return had;
  const plain = input.replace(/\([^)]*\)/g, "").replace(/[[\]{}°]/g, "");
  // "214LP/MP" and "5/6KK" share what stands before or after their slash; an "or" stands between two whole inputs.
  const sides = plain.split(/\s+or\s+|\s+\/\s+/).flatMap((side) => {
    const buttons = /^(.*?)((?:[LMH]?[PK]+|[A-DSX])(?:\/(?:[LMH]?[PK]+|[A-DSX]))+)$/.exec(side.trim());
    if (buttons) return buttons[2]!.split("/").map((b) => buttons[1]! + b);
    const ways = /^(\W*(?:[a-z]+\.?\s*)?)(\d+(?:\/\d+)+)(.*)$/i.exec(side.trim());
    return ways ? ways[2]!.split("/").map((w) => ways[1]! + w + ways[3]!) : [side.trim()];
  });
  const found = sides.flatMap((side) => {
    // What stands before an input that says its own directions: `c.5D` is the close one, `Nj.LP` a neutral jump.
    const bare = side.replace(/\b(dl|pf|W)\./g, "").replace(/^(?:close|far|cl|c|f|s|d|rs|ds)\.?\s?(?=\d)/i, "").replace(/^(?:nj|dj|vj)\.?\s?/i, "j.");
    const canon = bare.replace(/\s+/g, "").replace(/\+/g, "").replace(/j\.?5?(?=\D|$)/g, "j").replace(/j\./g, "j").replace(/^[789](?=[LMH]?[PK]$)/, "j").replace(/>/g, "~");
    // Written with words or short names ("cr.LK", "QCF+P"): read as what a person types.
    const read = /^(?:cr|st|cl|far|c|s|crouch|stand|jump|qc|hc|dp|rdp)/i.test(bare) ? readInput(bare.replace(/^(?:cl|close|far|f)\.?\s?(?=[A-Za-z])/i, "")).map((r) => r.replace(/^s/, "")) : [];
    return [canon, ...read.slice(0, 4)];
  });
  const near = /^\W*(?:(?:close|cl)\b\.?|c\.?(?=\d))|\((?:close|cl)\)|\/\s*cl\./i.test(input) ? "v" : /^\W*(?:(?:far|fr)\b\.?|f\.?(?=\d))|\((?:far|fr)\)|\/\s*fr\./i.test(input) ? "w" : undefined;
  const more = found.flatMap((k) => [
    // A jump by its direction: `8C`, `7/9C` and `7/8/9C+D` are `j.C` and `j.CD`; `j.8HP` is found by `8HP` too.
    ...(/^[789](?:[LMH]?[PK]|[A-DLMHS]){1,2}$/.test(k) ? [`j${k.slice(1)}`] : /^j[789](?!\d)/.test(k) ? [k.slice(1)] : []),
    // A move that takes any attack: `236X`, `236atk`, and any two: `236XX`.
    ...(/\d(?:XX|atkatk)$/.test(k) ? ["LM", "MH", "LH", "AB", "BC", "AC"].map((b) => k.replace(/(?:XX|atkatk)$/, b)) : /\d(?:X|atk)$/.test(k) ? ["L", "M", "H", "A", "B", "C"].map((b) => k.replace(/(?:X|atk)$/, b)) : []),
    // Two buttons of one kind after a motion, `236LP + HP`: `236PP` finds them.
    ...((two) => (two ? [two[1]! + two[2]! + two[2]!] : []))(/^(j?\d{3,})[LMH]([PK])[LMH]\2/.exec(k)),
    ...(k.includes("~") ? [noFives(k)] : []),
    ...(near ? [near + (/^[A-Z]/.test(k) ? `5${k}` : k)] : []),
  ]);
  const out = [...new Set([...found, ...more].filter((k) => k !== ""))];
  if (keys.size > 6000) keys.clear();
  keys.set(input, out);
  return out;
}

/**
 * How a typed input is found in a move's: a `P` finds each strength and the double, and `LP` finds a move that takes any punch.
 * A follow-up's mark may be left out: `5mpmp` finds `5MP~MP`.
 */
function patternOf(reading: string): string {
  let pattern = "";
  for (let i = 0; i < reading.length; ) {
    const rest = reading.slice(i);
    const stance = /^s([25])/.exec(rest);
    const button = /^([LMH])([PK])/.exec(rest) ?? /^(P+|K+)/.exec(rest);
    if (i > 0) pattern += "~?";
    if (stance) {
      pattern += `${stance[1]}(?!\\d)`;
      i += 2;
    } else if (button) {
      const [all, first, kind] = button;
      pattern += kind ? `(?:${all}|(?<![LMHPK])${kind}(?!${kind}))` : all!.length === 1 ? `[LMH]?${first}` : all;
      i += all!.length;
    } else if (rest[0] === "~") {
      pattern += "~";
      i += 1;
    } else {
      pattern += rest[0]!.replace(/[^\w]/, "\\$&");
      i += 1;
    }
  }
  return pattern.replace(/~\?~(~\?)?/g, "~");
}

/** How near a move's input is to a reading: 0 is the very input, larger is further, none when it is not found. */
function nearness(reading: string, input: string): number | undefined {
  // The buttons of one plain normal: "HP" is the standing one first.
  const bare = /^(?:[LMH]?[PK]+|[A-Z])$/.test(reading);
  const pattern = patternOf(reading);
  // A close or far button is asked for by name: only an input that says so answers.
  const whole = new RegExp(`^${bare ? "5?" : ""}${pattern}$`);
  const start = new RegExp(`^${bare ? "5?" : ""}${pattern}`);
  // A follow-up on its own, `6P` of `236HP~6P`; a button anywhere.
  const later = new RegExp(`${bare ? "(?<![A-Z])" : "~"}${pattern}`);
  let near: number | undefined;
  const written = reading.replace(/^s(?=[25])/, "");
  for (const short of keysOf(input)) {
    // A standing button that the page writes with no 5: "HP".
    const air = /^j\d\d/.test(short) && !reading.startsWith("j");
    const key = /^(?:[LMH]?[PK]+|[A-D])$/.test(short) ? `5${short}` : air ? short.slice(1) : short;
    const as = key === written || (bare && key === `5${written}`) ? 0 : whole.test(key) ? 1 : start.test(key) ? 2 : later.test(key) ? 4 : undefined;
    // A motion finds its move in the air too, after those of the ground.
    const now = air && as !== undefined ? Math.max(as, 2.5) : as;
    if (now !== undefined && (near === undefined || now < near)) near = now;
  }
  // The same input with words after it ("(CA)", "(Hold Lv.2)") comes after the plain one.
  return near === undefined ? undefined : near + (/\(/.test(input) ? 0.5 : 0);
}

const plainText = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const SMASH: Record<string, string> = { f: "forward", b: "back", u: "up", d: "down", n: "neutral" };
/** The long names of Smash's moves, which its pages write short: `fTilt`, `uAir`. */
const smashNames = (text: string): string[] => [...text.matchAll(/\b([fbudn])(Tilt|Smash|Air|Throw)\b/g)].flatMap((m) => [`${SMASH[m[1]!]} ${m[2]}`, `${SMASH[m[1]!]}${m[2]}`, `${m[1]} ${m[2]}`]);

/** The short names that players give a move, and that no page writes: a whole one of them comes before the start of a name. */
const labelsOf = (move: Move): string[] => [plainText(move.version ?? ""), .../drive impact/i.test(`${move.name} ${move.version}`) ? ["di"] : /drive rush/i.test(move.name) ? ["dr", "drc"] : /drive reversal/i.test(`${move.name} ${move.version}`) ? ["dr"] : []].filter((l) => l !== "");

/** Every word that finds a move by what it is called: its name, its version, its section, its strength. */
export function wordsOf(move: Move): string {
  const strength = { L: "light", M: "medium", H: "heavy" }[/([LMH])[PK]/.exec(move.input)?.[1] ?? ""] ?? "";
  const art = /^SA(\d)$/.exec(move.version ?? "")?.[1];
  const more = [
    move.version ?? "",
    move.section,
    // "(SA3)", "(VS1)": some pages say it beside the input.
    ...[...move.input.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]!),
    ...smashNames(`${move.name} ${move.input}`),
    art ? `super level ${art} lvl${art} lv${art} super${art}` : "",
    move.version === "CA" ? "critical art sa3 super" : "",
    /(PP|KK)$/.test(move.input) ? "ex od overdrive" : "",
    /drive impact/i.test(`${move.name} ${move.version}`) ? "di" : /drive (reversal|rush)/i.test(`${move.name} ${move.version}`) ? "dr drc" : "",
    /throw/i.test(`${move.section} ${move.guard ?? ""}`) ? "throw grab" : "",
    /overhead/i.test(move.guard ?? "") ? "overhead" : /^low$/i.test(move.guard ?? "") ? "low" : "",
    strength,
  ];
  const name = plainText(move.name);
  // "senpukyaku" finds "Senpu-kyaku".
  return ` ${name} ${name.replace(/ /g, "")} ${plainText(more.join(" "))} `;
}

/** The moves that `typed` finds, the nearest first; all of them, in their order, for an empty text. `game` is how its pages start. */
export function findMoves(moves: Move[], typed: string, game = ""): Move[] {
  const text = typed.trim();
  if (text === "") return moves;
  const numbered = numbersButtons(game);
  const readings = numbered ? [] : readInput(text);
  const found = findBy(moves, text, readings, numbered);
  // SNK's punches are A and C, its kicks B and D: `236A` finds a move that the page writes once for both, `236P`, and `qcf p` finds `236A` and `236C`.
  // And a game with one standing button has no far one: `far hp` is its `5HP`.
  const either = readings.flatMap((r) =>
    /^[vw]5/.test(r) ? [r.replace(/^[vw]/, "s")] :
    /\d[A-D]$/.test(r) ? [r.replace(/[AC]$/, "P").replace(/[BD]$/, "K")] : /\dP$/.test(r) ? ["A", "C"].map((b) => r.slice(0, -1) + b) : /\dK$/.test(r) ? ["B", "D"].map((b) => r.slice(0, -1) + b) : [],
  );
  if (found.length > 0 || either.length === 0) return found;
  const far = readings.some((r) => r.startsWith("w"));
  return findBy(far ? moves.filter((m) => !keysOf(inputFor(m)).some((k) => k.startsWith("v"))) : moves, "", either, false);
}

/** The input that the search reads: a page may keep "close" for the name only, `C` called "c.5C". */
const inputFor = (move: Move): string => {
  if (/^[cf]\.5[A-D]$/.test(move.name)) return move.name;
  // The heading or the name may be all that says it: `5MP` under "Close Normals".
  const near = /^5?(?:[LMH]?[PK]|[A-DLMHS])$/.test(move.input) ? /\b(close|far)\b/i.exec(`${move.name} ${move.section}`)?.[1]?.toLowerCase() : undefined;
  return near ? `${near === "close" ? "cl" : "fr"}.${move.input}` : move.input;
};

function findBy(moves: Move[], text: string, readings: string[], numbered: boolean): Move[] {
  const raw = rawOf(numbered ? lettersOf(text) : text);
  const words = text.split(/\s+/).map((word) => ({ word: plainText(word), readings: numbered ? [] : readInput(word) }));
  const name = plainText(text);
  const least = (all: (number | undefined)[]) => all.reduce((a, b) => (a === undefined ? b : b === undefined ? a : Math.min(a, b)), undefined);
  const found = moves.flatMap((move, at) => {
    const all = wordsOf(move);
    // As the page writes it, as a whole input, as a name, then word by word: "hp hadoken", "od tatsu".
    const asWritten =
      raw === ""
        ? undefined
        : least(
            [move.input, ...choices(move.input)].map((one) => {
              const written = rawOf(numbered ? lettersOf(one) : one);
              return written === raw ? -1 : (numbered || /\d|~/.test(raw + written)) && written.startsWith(raw) ? 2 : numbered && raw.length > 1 && /\d/.test(raw) && written.includes(raw) ? 4 : undefined;
            }),
          );
    const asInput = least(readings.map((r) => nearness(r, inputFor(move))));
    const asName = name === "" ? undefined : labelsOf(move).includes(name) ? 1.4 : all.startsWith(` ${name}`) ? 1.5 : all.includes(` ${name}`) ? 3 : name.length > 2 && all.includes(name) ? 5 : undefined;
    const each = words.length > 1 && words.every((w) => (w.word !== "" && all.includes(` ${w.word}`)) || w.readings.some((r) => nearness(r, inputFor(move)) !== undefined)) ? 3.5 : undefined;
    const near = least([asWritten, asInput, asName, each]);
    return near === undefined ? [] : [{ move, near, at }];
  });
  found.sort((a, b) => a.near - b.near || a.at - b.at);
  return found.map((f) => f.move);
}

/** The names among `list` that `typed` finds, those that start with it first: a game or a character. */
export function findNames<T>(all: T[], typed: string, namesOf: (one: T) => string): T[] {
  const name = plainText(typed);
  if (name === "") return all;
  const rank = (one: T): number => {
    const words = plainText(namesOf(one));
    const letters = words.split(" ").map((w) => (/^\d/.test(w) ? w : w[0])).join("");
    return ` ${words} `.includes(` ${name} `) && !words.startsWith(name) ? 0.5 : words.startsWith(name) ? (words === name || plainText(namesOf(one)).split(" ").includes(name) ? 0 : 0.7) : ` ${words}`.includes(` ${name}`) ? 1 : letters.startsWith(name.replace(/ /g, "")) ? 2 : name.split(" ").every((w) => ` ${words}`.includes(` ${w}`)) ? 3 : name.length > 2 && words.replace(/ /g, "").includes(name.replace(/ /g, "")) ? 4 : -1;
  };
  return all.map((one, at) => ({ one, at, near: rank(one) })).filter((r) => r.near >= 0).sort((a, b) => a.near - b.near || a.at - b.at).map((r) => r.one);
}
