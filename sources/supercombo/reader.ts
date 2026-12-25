// One reader for the frame data of every game of the wiki. A game's page writes each move with templates of named values
// (`AttackData-SFV`, `FrameData-SF6`, ...). The names differ from game to game (`hitAdv`, `advHit`, `onHit`, `Hit Adv`), so `ROLES`
// says what each one is, and a name that it lacks is kept with its value as a fact: a game that the wiki adds later reads too.
import type { Fact, Move } from "./moves";
import { bare, type Heading, headingsOf, plainOf, type Template, templatesOf } from "./wikitext";

type Role = "startup" | "active" | "recovery" | "total" | "hit" | "block" | "advantage" | "damage" | "guard" | "cancel" | "invincible";

/** What each name of a value stands for, whatever its case and signs (`bare`). */
const ROLES: Record<string, Role> = {
  startup: "startup", impact: "startup", factive: "startup",
  active: "active", activeframes: "active", sctive: "active",
  recovery: "recovery",
  total: "total", totalframes: "total", totalduration: "total",
  hitadv: "hit", advhit: "hit", onhit: "hit", hit: "hit",
  blockadv: "block", advblock: "block", onblock: "block", block: "block", blkadv: "block", advguard: "block", onshield: "block", safety: "block",
  frameadv: "advantage", advantage: "advantage",
  damage: "damage",
  guard: "guard", attack: "guard", hitlevel: "guard", level: "guard", attacklevel: "guard",
  cancel: "cancel", cancels: "cancel", canceloptions: "cancel",
  invuln: "invincible", invul: "invincible", invulnerability: "invincible", fullinvuln: "invincible",
};

/** Values that place a move on its page or name it, and are no frame data. */
const ASIDE = /^(image|imageheight|imagewidth|caption|hitbox|images|hitboxes|linkname|subtitle|header|anchor|imagesize|moveid|chara|movetype|cat|type|name|move|input|data|version|command|motion|icons|extended|phases|projtype|juggleinfo|noheader|border|align|ps|additionalinfo|description|notes)\d*$/;

/** The names of values that a person would not read as they are written. */
const NAMES: Record<string, string> = {
  punishadv: "Punish Counter", perfparryadv: "Perfect Parry", drcancelhit: "Drive Rush cancel, on hit", drcancelblk: "Drive Rush cancel, on block",
  afterdrhit: "After Drive Rush, on hit", afterdrblk: "After Drive Rush, on block", dmgscaling: "Damage scaling", chip: "Chip damage", hitconfirm: "Hit confirm window",
  drivegain: "Drive gained", drivedmghit: "Drive taken, on hit", drivedmgblk: "Drive taken, on block", supergainhit: "Super gauge, on hit", supergainblk: "Super gauge, on block",
  atkrange: "Range", actrange: "Range for a throw", projspeed: "Projectile speed", movedist: "Distance moved", rangenotes: "Range notes", pushbackhit: "Pushback, on hit", pushbackblk: "Pushback, on block",
  jugstart: "Juggle start", jugincrease: "Juggle increase", juglimit: "Juggle limit", modern: "Modern controls",
  kd: "Knockdown", kdr: "Knockdown, quick rise", kdrb: "Knockdown, back rise", hcwinvt: "Hit confirm, V-Trigger", hcwinspca: "Hit confirm, special", hcwintc: "Hit confirm, target combo", hcwinnotes: "Hit confirm notes",
  onhitcrouch: "On hit, crouching", counteradv: "On counter hit", oncounterhit: "On counter hit", counterhit: "On counter hit", counter: "On counter hit", chadv: "On counter hit",
  selfmeterwhiff: "Meter, on whiff", selfmeterhit: "Meter, on hit", selfmeterblock: "Meter, on block", oppmeterhit: "Opponent's meter, on hit", oppmeterblock: "Opponent's meter, on block", karadistance: "Kara distance", metergain: "Meter gained",
  flawlessblockadv: "On flawless block", fblkadv: "On flawless block", hitcanceladv: "Cancel, on hit", blockcanceladv: "Cancel, on block", advblockcrouch: "On crouching block",
  strikeinvuln: "Invincible to strikes", projinvuln: "Invincible to projectiles", throwinvuln: "Invincible to throws", advpushblock: "On pushblock", advparry: "On parry", advdash: "On dash cancel",
  dizzytime: "Dizzy timer", gdamage: "Guard damage", guage: "Gauge", counterdmg: "Counter damage", varforce: "Variable force", fixforce: "Fixed force", bkb: "Base knockback", kbg: "Knockback growth", iasa: "Actionable from", landlag: "Landing lag", autocancel: "Auto-cancel",
  standdamage: "Stand damage", ips: "Infinite prevention", meterwhiff: "Meter, on whiff", meterhit: "Meter, on hit", ccst: "Crush counter state", ccadv: "Crush counter advantage", ccvg: "Crush counter V-Gauge",
  bdamage: "Block damage", gcrush: "Guard crush", psp: "Phase shift points", dversion: "D version", shielddmg: "Shield damage", blockadv: "On block",
  jp: "Juggle potential", jc: "Juggle cost", js: "Juggle start", crushnotes: "Crush notes", counterhitdamage: "Counter hit damage",
};

/** Two words that two pages of names run together: `flowDamage` is "Flow damage", `Feint Cancel` "Feint cancel". */
const factName = (raw: string): string => {
  const words = raw.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The files that a value names, without what the wiki's own tags leave after a name ("x.png|thumb", "x.png,"). */
const filesOf = (value: string): string[] =>
  value
    .replace(/<!--[\s\S]*?-->/g, "")
    // A comma parts two files only after a whole one: a name may hold a comma of its own.
    .split(/[|\n]|(?<=\.(?:png|gif|jpe?g|webp|webm|mp4))\s*,\s*/i)
    .map((f) => f.replace(/^[\s[]*(?:File:|Image:|image\d*=)?/i, "").replace(/[\]*\s,]+$/, ""))
    .filter((f) => /^[^<>{}#[\]]+\.(png|gif|jpe?g|webp|webm|mp4)$/i.test(f) && !/placeholder|^\.|filename/i.test(f));

/** The pictures of a move, then those of its hitboxes: 6 at most, in the page's order. A game gives them in its data or in the box around it. */
function mediaOf(t: Template, around?: Template): { pictures?: string[]; boxes?: string[] } {
  const all = (kind: RegExp) => [...new Set([t, around].flatMap((from) => (from ? Object.entries(from.values).filter(([k]) => kind.test(k)).flatMap(([, v]) => filesOf(v)) : [])))].slice(0, 6);
  const [pictures, boxes] = [all(/^images?\d*$/), all(/^hitbox(es)?\d*$/)];
  return { ...(pictures.length ? { pictures } : {}), ...(boxes.length ? { boxes } : {}) };
}

const nothing = (value: string): boolean => /^(-+|–|—|n\/?a|\?+|none|tbd|x)?\.?$/i.test(value.trim());

/** The short codes of Street Fighter 6's page, in words. The other games' pages write words, or codes that their players know. */
const SF6_GUARD: Record<string, string> = { LH: "High or low", L: "Low", H: "Overhead", T: "Throw" };
const SF6_CANCEL: Record<string, string> = { Chn: "Chain", Sp: "Special", SA: "Super Art", TC: "Target combo" };
function inWords(template: string, role: Role, value: string): string {
  if (!/SF6/.test(template)) return value;
  if (role === "guard") return value.split(/,\s*/).map((g) => SF6_GUARD[g] ?? g).filter((g, i, all) => all.indexOf(g) === i).join(", ");
  if (role === "cancel") return value.split(/[\s,]+/).map((c) => SF6_CANCEL[c] ?? c).join(", ");
  return value;
}

/**
 * An input as one compact text: `236 + P` is `236P`. A page often writes it twice, once in numpad and once in icons (`2LP // 2 + LP`): once is enough.
 */
export function inputOf(raw: string): string {
  // Soulcalibur's page writes an eight-way run as `(3)_(6)_(9)B`: it is 33, 66 or 99 and B.
  const soul = /Icon-SC/.test(raw);
  const plain = plainOf(raw);
  const text = (soul ? plain.replace(/\((\d)\)/g, "$1$1").replace(/(\d)_(?=\d)/g, "$1/") : plain)
    .replace(/\n/g, " ")
    .trim()
    // "hold 2,8LK" and "hold 4, then 6P" are charges; "hold 14f" is a time.
    .replace(/\b(?:hold|charge|ch\.)\s*(?!\d+(?:-\d+)?\s*f(?:rames)?\b)(\d)\s*,?\s*(?:then\s+)?(?=\d)/gi, "[$1]")
    // "236 + 2P" takes two punches.
    .replace(/(\d\s*\+\s*)([23])([PK])\b/g, (_, before: string, n: string, b: string) => before + b.repeat(Number(n)))
    // Some of its pages write `33_66_99A`.
    .replace(/(\d\d)_(?=\d\d)/g, "$1/")
    // Killer Instinct's `3P/PPP` says three punches twice.
    .replace(/^3([PK])\s*\/\s*(\1{3})$/, "$2");
  const small = (s: string) => s.replace(/[\s+]/g, "").toLowerCase();
  const compact = (s: string) =>
    s
      .trim()
      // "hp", "lk": some pages write the buttons small.
      .replace(/^(?:[lmh][pk]|[pk])$/, (b) => b.toUpperCase())
      .replace(/([\d\]])\s*\+\s*(?=\[?(?:[LMH]?[PK]|[A-DSX])(?![a-z]))/g, "$1")
      .replace(/([\d\]])\s+(?=[\d[]|(?:[LMH]?[PK]+|[A-D])\b)/g, "$1")
      .replace(/^charge\s+(?=\[)/i, "")
      .replace(/(\[[1-4]\])\s*[,~]\s*(?=\d)/g, "$1")
      .replace(/j\.\s+/g, "j.")
      .replace(/\s*~\s*/g, "~");
  const sides = text.split(/\s*\/\/\s*|\s+\/\s+/).filter((s) => s !== "");
  if (sides.length > 1 && sides.every((s) => small(s) === small(sides[0]!))) return compact(sides[0]!);
  // "Stand LK/5LK" and "QCB+P/214MP": the side in numpad directions is the shorter to read, and says the strength.
  // In "Close 4/6C" the slash stands between two directions, and not between two ways to write one input.
  const pair = !/^[a-z]+\s*j?\d(?:\/\d)+/i.test(text) && /^(?:QC[FB]|HC[FB]|R?DP|Close|Far|Stand|Crouch|Jump|Back|Forward|Down)[^/]*\/\s*((?:cl|far|j\.?)?\s?\[?\d.*|(?:cl|far)[LMH][PK])$/i.exec(text);
  if (pair) return compact(pair[1]!);
  // The same input twice, side by side: "[4]6P [4]6LP" says the strength the second time. Soulcalibur's page writes each one so, `K K` too.
  const said = (s: string) => small(s.replace(/\s+or\s+/g, "/")).replace(/[lmh](?=[pk]$)/, "").replace(/^5/, "");
  for (const gap of text.matchAll(/\s+/g)) {
    const [one, two] = [text.slice(0, gap.index), text.slice(gap.index + gap[0].length)];
    if ((soul || /\d|^j/i.test(two)) && said(one) === said(two)) return compact(/[LMH][PK]$/.test(two) ? two : one);
  }
  return compact(text.replace(/\s*\/\/\s*/g, " or "));
}

/** Whether a text is an input by itself: `623LP`, `f5A>C`, never "Level 3" or "Normal". */
const isInput = (text: string): boolean => /^(?:(?:cl|far|close|st|cr|c|s|f|nj|dj|j|b)?\.?\s?)?(?:\[?\d\]?)*[A-Z]{1,3}\d?(?:\s*[>~+,]\s*(?:\[?\d\]?)*[A-Z]{1,3})*$/.test(text) && !/^(EX|OD|VT|VS|CA|MAX|SDM|DM|ES|GC|TC|PC|CH|KD|UOH|MAX2)\d?$/.test(text);

const SECTION_WORDS: Record<string, string> = {
  ground_normal: "Ground normals", normal: "Normals", air_normal: "Air normals", command_normal: "Command normals", target_combo: "Target combos", special: "Special moves", super: "Super Arts", ca: "Super Arts",
  throw: "Throws", drive: "Drive", taunt: "Taunts", fatal_blow: "Fatal Blow", string: "Strings", kameo: "Kameo moves",
};
/** A kind of move as its section's title: `air_normal`, `HorizontalAttacks`, `Special`. */
const sectionOf = (raw: string): string => {
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (/^air_normal/.test(key)) return SECTION_WORDS.air_normal!;
  return SECTION_WORDS[key] ?? factName(plainOf(raw));
};

/** The heading that a move stands under: the nearest one that is no move's own name. */
function headingFor(headings: Heading[], at: number, own: string[]): Heading | undefined {
  const mine = own.map(bare).filter((s) => s !== "");
  let level = 7;
  for (let i = headings.length - 1; i >= 0; i--) {
    const h = headings[i]!;
    if (h.at > at || h.level >= level) continue;
    level = h.level;
    const text = bare(h.text);
    if (h.level > 4 || mine.some((m) => m === text) || /\d/.test(h.text) || isInput(h.text)) continue;
    return h;
  }
  return undefined;
}

/** The values of one template as a move's. */
function valuesOf(t: Template, names: Record<string, string>): Partial<Move> {
  const move: Partial<Record<Role, string>> = {};
  const more: Fact[] = [];
  for (const [key, raw] of Object.entries(t.values)) {
    if (ASIDE.test(key) || raw === "") continue;
    const value = plainOf(raw).replace(/\n/g, ", ");
    if (nothing(value)) continue;
    // Street Fighter Alpha's pages call "Block" how a move is blocked, and Thrill Kill's "hit", where the others give its advantage.
    const named = ROLES[key];
    const role = (named === "block" || named === "hit") && /^[a-z/ ,&]+$/i.test(value) && /\b(high|low|mid|any|over|overhead|unblockable|throw)\b/i.test(value) ? "guard" : named;
    // Some games write an advantage with no sign: `5` is `+5`.
    const signed = (role === "hit" || role === "block" || role === "advantage") && /^[1-9]\d*$/.test(value) ? `+${value}` : value;
    if (role && move[role] === undefined) move[role] = inWords(t.name, role, signed);
    else more.push([NAMES[key] ?? factName(names[key] ?? key), value]);
  }
  const notes = [t.values.description, t.values.notes].map((n) => plainOf(n ?? "")).filter((n) => !nothing(n) && !/^A Bullet Point/.test(n)).join("\n");
  return { ...move, ...(more.length ? { more } : {}), ...(notes ? { notes } : {}) };
}

/** Motions and directions as some pages write them in words. */
const SPELLED: Record<string, string> = { qcf: "236", qcb: "214", dp: "623", rdp: "421", hcf: "41236", hcb: "63214", "360": "360", "720": "720", b: "4", f: "6", d: "2", u: "8", db: "1", df: "3", ub: "7", uf: "9", "[b]": "[4]", "[d]": "[2]" };

/** An input that a page writes beside its name, in words or numpad: `qcf x2 P` is `236236P`. None when the text is anything else, such as a name. */
function readsAsInput(raw: string): string | undefined {
  const text = plainOf(raw).replace(/\n/g, " ").trim();
  const [, before = "", middle = "", after = ""] = /^((?:\(?(?:air|jump|in air|close|far)\)?\s+)?)(.*?)((?:\s*\([^)]*\))?)$/i.exec(text) ?? [];
  const words = middle.split(/\s*>\s*/).map((part) => {
    const body = part
      .replace(/(\d\s*\+\s*)([23])([PK])\b/g, (_, before: string, n: string, b: string) => before + b.repeat(Number(n)))
      .replace(/\b(qcf|qcb|hcf|hcb|360)\s*x\s*2\b/gi, "$1 $1")
      .split(/[\s~+]+|(?<=\])/)
      .map((w) => SPELLED[w.toLowerCase()] ?? w)
      .join("");
    return /^(?:j\.?|tj)?(?:\[?\d\]?)+(?:\/\d)*(?:[LMH]?[PK]{1,3}|[A-DS]{1,3})(?:\/(?:j\.?)?(?:\[?\d\]?)*(?:[LMH]?[PK]{1,3}|[A-DS]{1,3}))*$/.test(body) ? body : undefined;
  });
  if (middle === "" || words.some((w) => w === undefined)) return undefined;
  return `${before.replace(/[()]/g, "").replace(/^(?:air|jump|in air)\s/i, "j.").replace(/^(close|far)/i, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())}${words.join(">")}${after}`;
}

/** The input of one version of a move: its own when the version is one (`623LP` of `623P`), a strength put in the move's (`LP`), or the move's. */
function versionInput(input: string, version: string): { input: string; version?: string } {
  if (version === "") return { input };
  const read = readsAsInput(version);
  const written = read ?? inputOf(version);
  // A version that holds a whole motion says no more that the move is one of the air.
  const own = /^(?:j\.?\d|\((?:in )?air\))/i.test(input) && /^\[?[1-6]/.test(written) ? `j.${written}` : written;
  // What a page adds after an input stays after it: `214K (air)` and `LK` are `214LK (air)`.
  const [, plain = input, note = ""] = /^(.+?)(\s*\([^()]*\))?$/.exec(input) ?? [];
  const motion = /\d\D*\d/.test(plain.replace(/\/.*$/, ""));
  if (/^[LMH][PK]$/.test(own)) {
    if (plain.endsWith(own)) return { input };
    if (/(?<![LMHPK])[PK]$/.test(plain)) return { input: plain.slice(0, -1) + own + note };
    if (motion && /[LMH][PK]$/.test(plain)) return { input: plain.slice(0, -2) + own + note };
  }
  // A button of the ones that the move takes: `A` of `236A/C`, `L` of `236X`, `B` of `214K` where K is either kick.
  if (/^[A-DLMHS]$/.test(own)) {
    const taken = /^(.*?)(?:[A-DLMHS](?:\/[A-DLMHS])+|X|atk|(?<![LMHPK])[PK](?:\/[PK])*)$/.exec(plain);
    if (taken && taken[1] !== "" && (/([XPK]|atk)$/.test(plain) || plain.slice(taken[1]!.length).includes(own))) return { input: taken[1]! + own + note };
  }
  if (read && !motion && /\d/.test(read)) return { input: own };
  if ((input === "" || !motion || /\d\D*\d/.test(own)) && isInput(own) && !(own.length === 1 && input !== "")) return { input: own };
  // "x1" and "Hit 2" say which hit it is, and no input.
  return { input: input === "" && /\d/.test(own) && !/^(x\s?\d|(hits?|level|lvl|lv\.?|stage|part)\s?\d|\d+\s?(hits?|st|nd|rd|th)\b)/i.test(own) ? own : input, version: own };
}

const isMoves = (name: string): boolean => /^(AttackData|FrameData|Throwk?Data)/i.test(name) && !/Header|Cargo|Key|-Box|Glance|Row$/i.test(name);

/** The moves of a page, in its order. */
export function movesOf(page: string): Move[] {
  const text = page.replace(/<!--[\s\S]*?-->/g, "").replace(/<\/?nowiki\s*\/?>/gi, "");
  const headings = headingsOf(text);
  const boxes = templatesOf(text, (n) => /^MoveData/i.test(n) && !/Cargo/i.test(n));
  // The names of the values as the page writes them, for a fact that this reader does not know.
  const names: Record<string, string> = {};
  for (const m of text.matchAll(/^\s*\|\s*([A-Za-z][\w .\-/]*?)\s*=/gm)) names[bare(m[1]!)] ??= m[1]!;
  const moves: Move[] = [];
  const places = new Map<Move, Heading>();
  const starts: number[] = [];
  let baseInput = "";
  let box = 0;
  for (const t of templatesOf(text, isMoves)) {
    while (box < boxes.length && boxes[box]!.to < t.to) box++;
    const around = boxes[box] && boxes[box]!.from < t.from ? boxes[box] : undefined;
    const from = (key: string): string => t.values[key] || around?.values[key] || "";
    // The box says "Far 5C" where the table in it has `5C` alone.
    const wider = around?.values.input && t.values.input && /^\W*(far|close)\b/i.test(plainOf(around.values.input)) && inputOf(around.values.input).endsWith(inputOf(t.values.input)) ? around.values.input : undefined;
    let raw = inputOf(wider ?? from("input"));
    // A name of two lines has its icons on the second: "6D-D <br> 6 D - D".
    let name = (plainOf(from("name") || from("move")).split("\n")[0] ?? "").trim();
    let version = plainOf(t.values.version || t.values.command || "").replace(/\n/g, " ");
    // Some games write the input beside the name, others the name beside the input.
    const beside = from("subtitle");
    const side = plainOf(beside).replace(/\n/g, " ").trim();
    if (raw === "" && side !== "") {
      const read = readsAsInput(beside);
      if (read) raw = read;
      else if (/^(armed|unarmed)$/i.test(side)) version ||= side;
      else if (readsAsInput(name) || /^(?:[a-z]{1,2}\.?)?\d?[A-D](?:\+[A-D])?$/.test(name) || (/\d/.test(name) && /^(?:Apron|OTG|[\dA-Z.:>+\s])+$/.test(name.replace(/\([^)]*\)/g, "")) && /[a-z]{2}/.test(side))) [raw, name] = [inputOf(name), side.replace(/^([\x20-\x7e\u00c0-\u017f]+)\/.*$/, "$1")];
    }
    // A page may keep the motion for the picture's caption, and only the strength for the table; or the input for the name alone, as "2A" and "J.A".
    if (raw === "" && name !== "") raw = readsAsInput(from("caption")) ?? (/^(?:[a-z]{1,2}\.\s?)?\d*(?:\s*\+\s*|\s+)?(?:[LMH]?[PK]|[A-D])(?:\+[A-D])?$/i.test(name) && /[\d.]/.test(name) ? inputOf(name) : "");
    if (raw === "" && name === "") {
      raw = inputOf(from("icons")) || readsAsInput(from("caption").replace(/~>/g, ">").toUpperCase()) || "";
      // A version in a box of its own, with no name: it is one more of the move before it.
      const last = moves.at(-1);
      if (raw === "" && version !== "" && last && around) [raw, name] = [baseInput, last.name];
    } else baseInput = raw;
    const input = versionInput(raw, version);
    const kind = t.values.movetype || t.values.cat || t.values.type || "";
    const under = kind ? undefined : headingFor(headings, t.from, [name, input.input, inputOf(from("input"))]);
    const section = kind ? sectionOf(kind) : (under?.text ?? "Moves");
    // A page that writes the button alone says by its heading that it is a crouching or a jumping one.
    if (input.input === "") input.input = name;
    const alone = /^(?:[LMH]?[PK]|[A-D])$/.test(input.input);
    const stance = !alone || /stand/i.test(section) ? "" : /^crouch/i.test(section) ? "2" : /^((neutral|diagonal|forward|vertical|angled) )?(jump|air (normal|attack))/i.test(section) ? "j." : "";
    if (bare(name) === bare(input.input)) name = "";
    input.input = stance + input.input;
    const move: Move = {
      input: input.input,
      name: name || input.input,
      ...(input.version ? { version: input.version } : {}),
      section,
      ...valuesOf(t, names),
      ...mediaOf(t, around),
    };
    // The levels of Street Fighter 6's Super Arts stand on no page: the least part of its damage that a super keeps in a combo tells them apart.
    const level = /SF6/.test(t.name) && /^super$/i.test(kind) ? /(\d+)% Min/i.exec(t.values.dmgscaling ?? "")?.[1] : undefined;
    if (level && SA_LEVELS[level] && !move.version) move.version = /\(CA\)|critical art/i.test(name) ? "CA" : SA_LEVELS[level];
    const drive = kind === "drive" ? DRIVE.find(([input]) => input.test(move.input))?.[1] : undefined;
    if (drive && !move.version && !move.name.includes(drive)) move.version = drive;
    if (move.input === "" || move.input.includes("{{{")) continue;
    moves.push(move);
    starts.push(t.from);
    if (under) places.set(move, under);
  }
  nameLevels(moves);
  nameSections(moves, headings, places, starts);
  return bySection(tellApart(withoutTwins(moves)));
}

/** The moves with each section whole, at the place where the page starts it: a page may put a jump's button between two of the ground. */
function bySection(moves: Move[]): Move[] {
  const sections = new Map<string, Move[]>();
  for (const move of moves) sections.set(move.section, [...(sections.get(move.section) ?? []), move]);
  return [...sections.values()].flat();
}

/** Street Fighter 6's Drive moves have a name of their own for each character: what every player calls them is their version. */
const DRIVE: [RegExp, string][] = [
  [/^\[?HPHK\]?/, "Drive Impact"],
  [/^6HPHK/, "Drive Reversal"],
];

const SA_LEVELS: Record<string, string> = { 30: "SA1", 40: "SA2", 50: "SA3" };

/** A super that deals no damage says no level: it is the one level that the page's others leave. */
function nameLevels(moves: Move[]): void {
  const supers = moves.filter((m) => m.section === "Super Arts");
  const levels = Object.values(SA_LEVELS);
  const has = levels.filter((level) => supers.some((m) => m.version === level));
  if (has.length !== 2) return;
  for (const m of supers) if (!m.version && /^\d{4,}/.test(m.input)) m.version = levels.find((level) => !has.includes(level))!;
}

const same = (m: Move): string => JSON.stringify([m.section, m.input, m.name, m.version]);

/**
 * A page may give a character's moves twice, for two modes, each time under the same headings ("Standing Normals" of 3rd Strike's Yun, then of his
 * Genei Jin). Where the same input then stands in both, each section takes the name of its mode, of the heading over it, or a number.
 */
function nameSections(moves: Move[], headings: Heading[], places: Map<Move, Heading>, starts: number[]): void {
  const groups = new Map<string, Map<Heading, Move[]>>();
  for (const move of moves) {
    const place = places.get(move);
    if (!place) continue;
    const group = groups.get(move.section) ?? new Map<Heading, Move[]>();
    groups.set(move.section, group.set(place, [...(group.get(place) ?? []), move]));
  }
  const overOf = (h: Heading) => headings.filter((x) => x.at < h.at && x.level < h.level).at(-1);
  // A heading of a mode holds no move itself: the headings after it do.
  const modeOf = (h: Heading) => headings.filter((x, i) => x.at < h.at && /\b(frame data|mode|stance|form|install)\b/i.test(x.text) && !starts.some((at) => at > x.at && at < (headings[i + 1]?.at ?? Infinity))).at(-1)?.text.replace(/\s*frame data$/i, "");
  // Two modes of a page have all their sections named, those too whose moves differ.
  const twice = [...groups].filter(([, group]) => {
    const seen = new Set<string>();
    return group.size > 1 && [...group.values()].some((part) => {
      const keys = new Set(part.map(same));
      const met = [...keys].some((k) => seen.has(k));
      for (const k of keys) seen.add(k);
      return met;
    });
  });
  const modal = twice.some(([, group]) => [...group.keys()].some((h) => modeOf(h)));
  for (const [section, group] of modal ? groups : twice) {
    const taken = new Set<string>();
    const overs = new Set([...group.keys()].map((h) => overOf(h)?.text));
    for (const [h, part] of group) {
      const [mode, over] = [modeOf(h), overOf(h)?.text];
      const base = mode ? `${mode}: ${section}` : !modal && over && overs.size > 1 ? `${over}: ${section}` : section;
      let title = base;
      for (let n = 2; taken.has(title); n++) title = `${base} (${n})`;
      taken.add(title);
      for (const move of part) move.section = title;
    }
  }
}

/** Two moves of one input and name, whose stance or box tells them apart: that is their version. */
function tellApart(moves: Move[]): Move[] {
  const groups = new Map<string, Move[]>();
  for (const m of moves) groups.set(same(m), [...(groups.get(same(m)) ?? []), m]);
  for (const group of groups.values()) {
    if (group.length < 2 || group[0]!.version) continue;
    const stances = group.map((m) => m.more?.find(([name]) => name === "Stance")?.[1]);
    if (new Set(stances).size === group.length) group.forEach((m, i) => stances[i] && (m.version = stances[i]!));
  }
  return moves;
}

/** Two copies of one move as one, when neither says what the other denies; none when they differ, as two versions of it do. */
function joined(a: Move, b: Move): Move | undefined {
  const out: Record<string, unknown> = { ...a };
  for (const [key, value] of Object.entries(b)) {
    if (key === "more") {
      const facts = new Map(a.more ?? []);
      for (const [name, v] of b.more ?? []) if (facts.has(name) && facts.get(name) !== v) return undefined;
      out.more = [...(a.more ?? []), ...(b.more ?? []).filter(([name]) => !facts.has(name))];
    } else if (out[key] === undefined) out[key] = value;
    else if (JSON.stringify(out[key]) !== JSON.stringify(value)) return undefined;
  }
  return out as Move;
}

/** The moves with none twice: a page may show one move in two tables, and one of them may say less. */
export function withoutTwins(moves: Move[]): Move[] {
  const out: Move[] = [];
  const at = new Map<string, number[]>();
  for (const move of moves) {
    const places = at.get(same(move)) ?? [];
    const place = places.find((i) => joined(out[i]!, move));
    if (place !== undefined) Object.assign(out[place]!, joined(out[place]!, move));
    else {
      at.set(same(move), [...places, out.length]);
      out.push(move);
    }
  }
  return out;
}

/** The pictures of the moves that a page shows, by input, for a game whose frame data stands on another page (Soulcalibur VI's key moves). */
export function picturesOf(page: string): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const box of templatesOf(page, (n) => /^MoveData/i.test(n))) {
    const { pictures } = mediaOf(box);
    const input = inputOf(box.values.input ?? "");
    if (pictures && input && !found.has(input)) found.set(input, pictures);
  }
  return found;
}
