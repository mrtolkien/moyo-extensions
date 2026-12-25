// The browser and the card of a move, on a stand-in host and a stand-in network. The pages are pieces of the SuperCombo wiki's own of
// 2026-12-24 (CC BY-SA 4.0), one for each way in which its games write a move.
import { expect, open, test } from "nsh/test";
import { type Data, keyOf, type Recent, split, withRecent } from "./api";
import { columnsOf, inColumn } from "./browse";
import { familyOf } from "./buttons";
import { facesOn, initials, placed, shapeOf } from "./faces";
import { fightersOf, gameOf, GAMES } from "./games";
import { sheetOf } from "./gif";
import { partsOfNumbers, spokenInput } from "./input";
import { logoOf } from "./logos";
import { type CardProps, type Move, numberIn, standingOf, stretchesOf } from "./moves";
import { drawable, drawnParts } from "./parts";
import { movesOf, withoutTwins } from "./reader";
import { findMoves, findNames } from "./search";
import { propsOf, together } from "./share";

const HADOKEN = (strength: string, name: string, startup: number, hit: string, block: string) => `{{FrameData-SF6 | chara = Ryu | moveType = Special
| input         = 236${strength}
| name          = ${name}
| images        = SF6_Ryu_236lp.png
| hitboxes      = SF6_Ryu_236p_hitbox.png
| startup       = ${startup}
| active        = -
| recovery      = 35
| total         = ${startup + 35}
| guard         = LH
| hitAdv        = ${hit}
| blockAdv      = ${block}
}}`;
const RYU = `= Normals =
{{FrameData-SF6 | chara = Ryu | moveId = ryu_2mk | moveType = ground_normal
| input         = 2MK
| modern        = 2M
| name          = Crouching Medium Kick
| images        = SF6_Ryu_2mk.png
| hitboxes      = SF6_Ryu_2mk_hitbox.png
| damage        = 500
| startup       = 8
| active        = 3
| recovery      = 19
| total         = 29
| guard         = L
| cancel        = Sp SA
| hitAdv        = {{sf6-adv|P|+1}}
| blockAdv      = {{sf6-adv|VM|-6}}
| notes         = DR cancel is delayed until after active frames
}}
${HADOKEN("LP", "LP Hadoken", 16, "{{sf6-adv|P|+2}}", "{{sf6-adv|VM|-5}}")}
${HADOKEN("HP", "HP Hadoken", 12, "{{sf6-adv|M|-2}}", "{{sf6-adv|VM|-9}}")}
{{FrameData-SF6 | chara = Ryu | moveType = Special
| input         = 623HP
| name          = HP Shoryuken
| startup       = 7
| hitAdv        = KD +37
| blockAdv      = {{sf6-adv|VM|-39}}
}}
{{FrameData-SF6 | chara = Ryu | moveId = ryu_236236p | moveType = Super
| input         = 236236P
| name          = Shinku Hadoken
| damage        = 400x5 (2000)
| dmgScaling    = 30% Minimum
| startup       = 7
| active        = -
| recovery      = 79
| total         = 86
| blockAdv      = {{sf6-adv|VM|-24}}
}}`;
const TERRY = `=== Special Moves ===
{{MoveData
|image=
|caption=
|name=Power Wave
|input={{Motion|236}}[[File:P.png]]
|data=
 {{AttackData-KoF03
 |damage=10
 |startup=14
 |active=-
 |advHit=-4
 |advBlock=-8
 |description= 
 }}
}}`;

const ofRyu = () => movesOf(RYU);
/** A move of any page, for the search. */
const mv = (input: string, name = input, more: Partial<Move> = {}): Move => ({ input, name, section: "", ...more });
const inputs = (moves: Move[]) => moves.map((m) => m.input);

test("a_page_gives_its_moves_with_their_numbers_and_pictures", () => {
  const [kick, , , , art] = ofRyu();
  expect([kick!.input, kick!.name, kick!.startup, kick!.active, kick!.recovery, kick!.hit, kick!.block, kick!.damage]).toEqual(["2MK", "Crouching Medium Kick", "8", "3", "19", "+1", "-6", "500"]);
  expect([kick!.pictures, kick!.boxes, kick!.guard, kick!.cancel]).toEqual([["SF6_Ryu_2mk.png"], ["SF6_Ryu_2mk_hitbox.png"], "Low", "Special, Super Art"]);
  expect([art!.input, art!.version, art!.startup]).toEqual(["236236P", "SA1", "7"]);
  const [wave] = movesOf(TERRY);
  expect([wave!.input, wave!.name, wave!.startup, wave!.hit, wave!.block, wave!.section]).toEqual(["236P", "Power Wave", "14", "-4", "-8", "Special Moves"]);
});

test("a_page_that_writes_its_inputs_in_another_way_gives_the_same_inputs", () => {
  const box = (values: string, table = "") => `{{MoveData\n${values}\n|data=\n{{AttackData-X\n|startup=5\n${table}\n}}\n}}\n`;
  const read = (page: string) => movesOf(page).map((m) => [m.input, m.name]);
  // A charge in icons, in words, and written twice.
  expect(read(box("|name=Sonic Boom\n|input=[[File:Cb.png]][[File:F.png]] + [[File:P.png]]"))).toEqual([["[4]6P", "Sonic Boom"]]);
  expect(read(box("|name=Spinning Bird Kick\n|input=hold 2,8LK"))).toEqual([["[2]8LK", "Spinning Bird Kick"]]);
  expect(read(box("|name=Rolling Attack\n|input=[4]6P [4]6LP"))).toEqual([["[4]6LP", "Rolling Attack"]]);
  // Soulcalibur's icons beside the same input in letters; a time is no charge.
  expect(read(box("|name=Kick Duo\n|input={{Icon-SC|K}} K") + box("|name=Throw\n|input={{Icon-SC|A}}{{Icon-SC|+}}{{Icon-SC|G}} A+G"))).toEqual([["K", "Kick Duo"], ["A+G", "Throw"]]);
  expect(read(box("|name=Hard Tag\n|input=Hold 14f [[File:A1.png]]/[[File:A2.png]]") + box("|name=Snap Back\n|input={{qcf}}+[[File:A1.png]]/[[File:A2.png]]"))).toEqual([["Hold 14f A1/A2", "Hard Tag"], ["236A1/A2", "Snap Back"]]);
  const input = (raw: string, version = "") => movesOf(box(`|name=Move\n|input=${raw}`, version && `|version=${version}`))[0]?.input;
  expect([input("4{{Icon-SC|AA}} 4(A)"), input("(3){{Icon-SC|5}}(6){{Icon-SC|5}}(9){{Icon-SC|B}} (3)_(6)_(9)B"), input("2{{Icon-SC|5}}8{{Icon-SC|B}} 2_8B")]).toEqual(["4(A)", "33/66/99B", "2/8B"]);
  expect([input("close 4/6C"), input("QCB+P/214MP"), input("3P/PPP"), input("j.LP j.LP"), input("[2]8L (charge 35-89 frames)")]).toEqual(["close 4/6C", "214MP", "PPP", "j.LP", "[2]8L (charge 35-89 frames)"]);
  expect([input("421P/K", "A"), input("j.236236P", "236236+LP"), input("6D <br> {{f}} {{AL-Button|F}}")]).toEqual(["421A", "j.236236LP", "6D"]);
  // The motion in the caption, the strength in the table.
  expect(read(box("|name=Mach Spin\n|caption={{Motion|236}} + {{Icon-Capcom|K}}", "|version={{Icon-Capcom|LK}}"))).toEqual([["236LK", "Mach Spin"]]);
  // The stance in the heading alone, and a version that is no input.
  expect(read(`== Crouching Normals ==\n${box("|name=Forward\n|input=mk")}== Jumping Normals ==\n${box("|name=Fierce\n|input=hp")}`)).toEqual([["2MK", "Forward"], ["j.HP", "Fierce"]]);
  expect(read(box("|name=5A\n|input=", "|version=x1"))).toEqual([["5A", "5A"]]);
});

test("the_same_move_twice_is_one_move", () => expect(withoutTwins([...ofRyu(), ...ofRyu()]).length).toBe(5));

test("a_search_takes_numpad_and_written_inputs_alike", () => {
  const fireballs = ["236LP", "236HP", "236236P"];
  for (const typed of ["236", "qcf", "QCF", "Qcf", "quarter circle forward"]) expect([typed, inputs(findMoves(ofRyu(), typed))]).toEqual([typed, fireballs]);
  for (const typed of ["236hp", "qcf hp", "QCF+HP", "qcf.hp"]) expect([typed, inputs(findMoves(ofRyu(), typed))[0]]).toEqual([typed, "236HP"]);
  for (const typed of ["2mk", "cr.mk", "cr mk", "crouching medium kick", "d+mk"]) expect([typed, inputs(findMoves(ofRyu(), typed))[0]]).toEqual([typed, "2MK"]);
  for (const typed of ["dp", "623", "srk", "shoryuken", "623p", "623 p"]) expect([typed, inputs(findMoves(ofRyu(), typed))]).toEqual([typed, ["623HP"]]);
  for (const typed of ["sa1", "qcfqcf p", "shinku"]) expect([typed, inputs(findMoves(ofRyu(), typed))]).toEqual([typed, ["236236P"]]);
  expect(findMoves(ofRyu(), "zzz")).toEqual([]);
  // SNK's A is a punch: the page writes both punches once.
  expect(inputs(findMoves(movesOf(TERRY), "qcf a"))).toEqual(["236P"]);
  expect(inputs(findMoves(movesOf(TERRY), "qcf b"))).toEqual([]);
});

test("a_search_reads_each_games_own_way_to_write_an_input", () => {
  const cases: [game: string, inputs: string[], typed: string[], first: string][] = [
    ["Street Fighter 6", ["2MK", "[4]6HP", "[2]8HK"], ["b,f+hp", "[b]f+hp", "46hp"], "[4]6HP"],
    ["Street Fighter 6", ["[4]6HP", "[2]8HK"], ["d,u+hk", "d u hk", "[d]u+hk"], "[2]8HK"],
    ["Street Fighter 6", ["5HP", "5HK", "5HP~HK", "5MP~LK"], ["hp>hk", "5hp > 5hk", "hp xx hk", "hp~hk"], "5HP~HK"],
    ["Street Fighter 6", ["236LP", "236PP", "720P"], ["qcf+2p", "236 2p", "od qcf p"], "236PP"],
    ["Street Fighter 6", ["236PP", "360LP", "720P"], ["360x2", "2x360"], "720P"],
    ["Super Street Fighter II Turbo", ["5HP / cl.HP", "5HP / fr.HP", "2MK"], ["fr.hp", "far hp"], "5HP / fr.HP"],
    ["Super Street Fighter II Turbo", ["5MK", "6MK", "2MK"], ["cr.forward", "crouching forward"], "2MK"],
    ["The King of Fighters '97", ["C+D", "2C", "7/9C", "7/8/9C+D"], ["j.c", "jc"], "7/9C"],
    ["The King of Fighters '97", ["C+D", "2C", "7/9C", "7/8/9C+D"], ["j.cd", "jump cd"], "7/8/9C+D"],
    ["The King of Fighters '97", ["236C", "623B", "214B"], ["dp+k", "623k", "srk b"], "623B"],
    ["Soulcalibur VI", ["6B", "33/66/99B", "22/88B"], ["66b", "33b"], "33/66/99B"],
    ["UMVC3", ["5H", "j.236X", "236H"], ["j.236h", "j.qcf h"], "j.236X"],
    ["UMVC3", ["5H", "j.5H", "2H"], ["jh", "j.h"], "j.5H"],
    ["The King of Fighters '97", ["41236C", "6321463214C"], ["hcbx2+c", "2hcb c", "63214x2 c"], "6321463214C"],
    ["Marvel vs Capcom 2", ["236LP", "236LP + HP airok"], ["236pp", "qcf pp"], "236LP + HP airok"],
    ["Mortal Kombat 1", ["D4", "DB4", "4"], ["down 4", "d4"], "D4"],
    ["Tekken 3", ["(1_b+1),1,2", "2,1"], ["1,1,2", "b+1,1,2"], "(1_b+1),1,2"],
  ];
  for (const [game, all, typed, first] of cases) for (const text of typed) expect([game, text, inputs(findMoves(all.map((i) => mv(i)), text, game))[0]]).toEqual([game, text, first]);
  expect(inputs(findMoves([mv("j.214K"), mv("214LK (hold)"), mv("214LK")], "214lk"))).toEqual(["214LK", "214LK (hold)", "j.214K"]);
  const stands = [mv("5MP", "Far Medium Punch", { section: "Far Normals" }), mv("5MP", "Close Medium Punch", { section: "Close Normals" })];
  expect([findMoves(stands, "cl.mp")[0]?.name, findMoves(stands, "far mp")[0]?.name]).toEqual(["Close Medium Punch", "Far Medium Punch"]);
  expect(findMoves([mv("j4A", "bAir"), mv("[6]A", "fTilt")], "forward tilt", "Super Smash Bros. Ultimate").map((m) => m.name)).toEqual(["fTilt"]);
});

test("a_game_and_its_characters_are_found_by_short_names", () => {
  const named = (typed: string) => findNames(GAMES, typed, (g) => `${g.name} ${g.also ?? ""}`)[0]?.name;
  expect([named("sf6"), named("3s"), named("mvc2"), named("motw")]).toEqual(["Street Fighter 6", "Street Fighter III: 3rd Strike", "Marvel vs. Capcom 2", "Garou: Mark of the Wolves"]);
  expect([named("kof2002"), named("kof97"), named("vsav"), named("st")]).toEqual(["The King of Fighters 2002", "The King of Fighters '97", "Darkstalkers 3", "Super Street Fighter II Turbo"]);
  expect(new Set(GAMES.map((g) => g.id)).size).toBe(GAMES.length);
  const found = fightersOf(gameOf("sf6")!, ["Street Fighter 6/Ryu/Data", "Street Fighter 6/Chun-Li/Data", "Street Fighter 6/Ryu", "Street Fighter V/Ryu", "Street Fighter 6/Mechanics"]);
  expect(found.map((f) => f.name)).toEqual(["Chun-Li", "Ryu"]);
});

test("an_input_is_drawn_with_the_buttons_of_its_game", () => {
  const drawn = (game: string, all: string[]) => all.map((input) => drawable(input, game));
  expect(drawn("Street Fighter 6", ["236HP", "[4]6P", "HP", "5LP", "214PP", "Taunt"])).toEqual([true, true, true, true, true, false]);
  expect(drawn("Street Fighter III: 3rd Strike", ["236236K (SA2)", "214LK (air)"])).toEqual([true, true]);
  expect(drawn("Soulcalibur VI", ["66A+B", "4KK", "6A(B)", "6aB"])).toEqual([true, true, false, false]);
  expect(drawn("Tekken 3", ["d/f+1,2", "f,f+3", "WS+1", "b+1+4"])).toEqual([true, true, false, true]);
  expect(drawn("Mortal Kombat 1", ["B12", "DB3", "S12", "DF1+EX"])).toEqual([true, true, false, false]);
  expect(partsOfNumbers("df+1,2").map((p) => (p.is === "way" ? p.way : p.is === "button" ? p.button : p.is))).toEqual([3, "1", "2"]);
  expect(partsOfNumbers("DF2", true).map((p) => (p.is === "way" ? p.way : p.is))).toEqual([2, 6, "button"]);
  expect(partsOfNumbers("U+F+1", true).map((p) => (p.is === "way" ? p.way : p.is))).toEqual([9, "button"]);
  expect(partsOfNumbers("BF2").map((p) => (p.is === "way" ? p.way : p.is === "button" ? p.button : p.is))).toEqual([4, 6, "2"]);
  expect([familyOf("The King of Fighters '97"), familyOf("Capcom vs SNK 2"), familyOf("SSBU"), familyOf("Street Fighter X Tekken")]).toEqual(["snk", "capcom", "smash", "capcom"]);
  expect([spokenInput("236HP"), spokenInput("J.214LK")]).toEqual(["quarter circle forward, heavy punch", "in the air, quarter circle back, light kick"]);
  // What a drawing would say otherwise than the wiki stays as its text.
  expect(drawn("Marvel vs Capcom 2", ["A1 or A2", "236A1 or A2"])).toEqual([false, false]);
  expect(drawn("UMVC3", ["236A1/A2", "Hold 14f A1/A2", "236+/"])).toEqual([false, false, false]);
  expect([...drawn("Street Fighter 6", ["5/6KK"]), ...drawn("Street Fighter V", ["4 or 5 or 6MPMK (VS1)"]), ...drawn("Pokken Tournament DX", ["]A[", "[A]"]), ...drawn("Street Fighter Alpha 2", ["236+ (Start)"])]).toEqual([false, false, false, true, false]);
  const buttons = (input: string, game: string) => drawnParts(input, game).map((p) => (p.is === "way" ? p.way : p.is === "button" ? p.button : p.is));
  expect([buttons("2KKK", "Plasma Sword"), buttons("B+H", "Rising Thunder"), buttons("j.D+H", "Rising Thunder")]).toEqual([[2, "K", "K", "K"], [4, "H"], ["word", 2, "H"]]);
});

test("five_games_are_recent_and_the_one_picked_last_comes_first", () => {
  let recent: Recent[] = [];
  ["sf6", "st", "kof97", "scvi", "garou"].forEach((id, i) => (recent = withRecent(recent, id, i)));
  const ids = () => recent.map((r) => r.id);
  expect(ids()).toEqual(["garou", "scvi", "kof97", "st", "sf6"]);
  recent = withRecent(recent, "sf6", 10);
  expect(ids()).toEqual(["sf6", "garou", "scvi", "kof97", "st"]);
  recent = withRecent(recent, "t5", 11);
  expect(ids()).toEqual(["t5", "sf6", "garou", "scvi", "kof97"]);
  // A game with no logo has a name of two short words at most: its cell is 48 points wide in a narrow pane.
  expect(GAMES.filter((g) => !logoOf(g) && !(g.short && g.short.length <= 11 && g.short.split(" ").every((w) => w.length <= 6))).map((g) => g.id)).toEqual([]);
});

/** A character's cell on a game's page, as the wiki draws one. */
const CELL = (page: string, file: string, size = 'width="56" height="56"', more = "") => `<div><a href="/w/${page}" title="x"><img alt="" src="/images/thumb/a/ab/${file}/56px-${file}" decoding="async" ${size} class="mw-file-element"${more} /></a></div>`;

test("a_games_page_gives_the_portraits_of_its_characters", () => {
  const twice = ' srcset="/images/thumb/a/ab/Ryu.png/84px-Ryu.png 1.5x, /images/thumb/a/ab/Ryu.png/112px-Ryu.png 2x"';
  const page = [
    '<a href="/w/Street_Fighter_6/Ryu">Ryu</a><a href="/w/File:Logo.png"><img src="/images/0/00/Logo.png" width="9" height="9" /></a>',
    CELL("Street_Fighter_6/Ryu", "Ryu.png", undefined, twice),
    CELL("Street_Fighter_6/Ryu", "Other.png"),
    CELL("Street_Fighter_6/E.Honda", "H.png"),
    CELL("Street_Fighter_6/Akuma_(Gouki)", "A.png"),
    CELL("Street_Fighter_6/Chun-Li%27s", "C.png", 'width="100" height="272"'),
    CELL("Street_Fighter_V/Ken", "K.png"),
  ].join("\n");
  const fighters = ["Ryu", "E. Honda", "Akuma", "Chun-Li's", "Ken"].map((name) => ({ name, pages: [] }));
  const faces = facesOn(page, "Street Fighter 6", fighters);
  expect(Object.entries(faces).map(([name, f]) => `${name} ${f.file}`)).toEqual(["Ryu thumb/a/ab/Ryu.png/112px-Ryu.png", "E. Honda thumb/a/ab/H.png/56px-H.png", "Akuma thumb/a/ab/A.png/56px-A.png", "Chun-Li's thumb/a/ab/C.png/56px-C.png"]);
  // A tile that stands for nobody yet gives way to the true picture.
  const random = [CELL("Street_Fighter_6/Ryu", "Portrait_X_Random.png"), CELL("Street_Fighter_6/Ryu", "Ryu.png"), CELL("Street_Fighter_6/Ken", "Emptyface_small.png")].join("");
  expect(Object.entries(facesOn(random, "Street Fighter 6", fighters)).map(([name, f]) => `${name} ${f.file}`)).toEqual(["Ryu thumb/a/ab/Ryu.png/56px-Ryu.png"]);
  expect(fightersOf(gameOf("mk11")!, ["Mortal Kombat 11/Stages", "Mortal Kombat 11/Jade"]).map((f) => f.name)).toEqual(["Jade"]);
  expect([initials("King Dedede"), initials("Ike"), initials("???")]).toEqual(["KD", "I", "?"]);
});

test("a_portrait_fills_its_box_and_shows_the_face", () => {
  const box = { width: 40, height: 40 };
  // A tall one keeps its top, a wide one its middle, and a name at the foot stays out.
  expect(placed({ file: "", width: 100, height: 200 }, box)).toEqual({ left: 0, top: 0, width: 40, height: 80 });
  expect(placed({ file: "", width: 80, height: 40 }, box)).toEqual({ left: -20, top: 0, width: 80, height: 40 });
  expect(placed({ file: "", width: 100, height: 100 }, box, 0.2)).toEqual({ left: -5, top: 0, width: 50, height: 50 });
  expect(placed({ file: "TFA_Cool_Portrait.png", width: 90, height: 180 }, box).top).toBe(-24);
  const of = (width: number, height: number) => shapeOf({ a: { file: "", width, height } });
  expect([of(100, 200), of(80, 50), of(400, 50), shapeOf({})]).toEqual([1, 1.6, 1.8, 1]);
});

test("a_bar_is_drawn_only_from_numbers_that_agree", () => {
  const frames = (move: Partial<Move>) => stretchesOf({ input: "x", name: "x", section: "", ...move })?.map((s) => `${s.is} ${s.frames}`);
  expect(stretchesOf(ofRyu()[0]!)?.map((s) => s.frames)).toEqual([7, 3, 19]);
  expect(frames({ startup: "5", active: "2(6)2", recovery: "10", total: "24" })).toEqual(["startup 4", "active 2", "gap 6", "active 2", "recovery 10"]);
  // A projectile: no colour stands for active frames that the wiki does not give.
  expect(frames({ startup: "10", recovery: "30", total: "40", block: "-3" })).toEqual(["startup 10", "recovery 30"]);
  expect([frames({ startup: "5", active: "2", recovery: "10" }), frames({ startup: "5", active: "until land", recovery: "3", total: "20" }), frames({ startup: "9", active: "9", recovery: "9", total: "12" })]).toEqual([undefined, undefined, undefined]);
});

test("an_advantage_has_its_sign_on_either_side", () => {
  const on = (value: string) => standingOf(value, "Tekken 3", "block");
  expect(["6-", "7+", "-6", "+7", "0", "KD +44"].map(numberIn)).toEqual([-6, 7, -6, 7, 0, 44]);
  expect(["1st= -8", "Hit 1: -26/ Hit 2t: -22", "4 hits = -4, 8 hits = -21"].map(numberIn)).toEqual([-8, -26, -4]);
  expect([on("6-"), on("7+"), on("6 - 8")]).toEqual(["even", "good", "good"]);
});

test("a_long_value_breaks_between_its_numbers", () => expect(["+3", "550 (600)", "5/7/9/11/...", "-14/-13", "14 ground, 10 air", "KD +44"].map(inColumn)).toEqual(["+3", "550\n(600)", "5/7/9/\n11/...", "-14/-13", "14 …", "KD +44"]));

/** A GIF of `frames` frames, `size` points on a side, each of another colour: its pixels are written with no compression. */
function gif(size: number, frames: number): Uint8Array {
  const out: number[] = [...new TextEncoder().encode("GIF89a"), size & 255, size >> 8, size & 255, size >> 8, 0b11110110, 0, 0];
  for (let i = 0; i < 128; i++) out.push((i * 2) & 255, (i * 5) & 255, (i * 11) & 255);
  for (let f = 0; f < frames; f++) {
    out.push(0x21, 0xf9, 4, 0, 5, 0, 0, 0, 0x2c, 0, 0, 0, 0, size & 255, size >> 8, size & 255, size >> 8, 0, 7);
    // Codes of 8 bits: 128 clears, and 100 colours later it clears again, before a code would need 9.
    const codes: number[] = [];
    for (let i = 0; i < size * size; i++) {
      if (i % 100 === 0) codes.push(128);
      codes.push((i + f * 9) % 120);
    }
    codes.push(129);
    for (let i = 0; i < codes.length; i += 255) {
      const block = codes.slice(i, i + 255);
      out.push(block.length, ...block);
    }
    out.push(0);
  }
  return new Uint8Array([...out, 0x3b]);
}

test("a_gif_becomes_a_sheet_of_its_frames_that_fits_a_card", async () => {
  const bytes = gif(180, 24);
  const start = performance.now();
  const made = (await sheetOf(bytes, 200 * 1024))!;
  const took = performance.now() - start;
  console.log(`a GIF of ${bytes.length >> 10} KB took ${Math.round(took)} ms and gave ${made.ms.length} frames in ${made.sheet.length >> 10} KB`);
  expect(made.sheet.length <= 200 * 1024 && made.still.length <= 200 * 1024 && [...made.sheet.subarray(1, 4)]).toEqual([80, 78, 71]);
  expect([made.ms.length > 1, made.ms.every((ms) => ms >= 20)]).toEqual([true, true]);
  expect(await sheetOf(new Uint8Array([1, 2, 3]), 200 * 1024)).toBe(undefined);
});

test("a_damaged_gif_ends_and_a_gif_with_two_colour_tables_keeps_its_colours", async () => {
  const bytes = (hex: string) => new Uint8Array(hex.match(/../g)!.map((b) => parseInt(b, 16)));
  // Its data holds a code that no reader has seen yet: this once went on for ever.
  await sheetOf(bytes("47494638396108000800810000ff000000ff000000ffffff002c0000000008000800000203c47f05003b"), 200 * 1024);
  // 2 × 2 points: a frame with colours of its own, then two with the shared ones, red alone and then green, blue, yellow, green.
  const codes = (points: number[]) => {
    let [held, have] = [0, 0];
    const out: number[] = [];
    // A clear before each two points, so that a code stays 3 bits long.
    for (const c of [4, points[0]!, points[1]!, 4, points[2]!, points[3]!, 5]) for (held |= c << have, have += 3; have >= 8; have -= 8, held >>= 8) out.push(held & 255);
    if (have > 0) out.push(held & 255);
    return [out.length, ...out].map((b) => b.toString(16).padStart(2, "0")).join("");
  };
  const head = "47494638396102000200810000ff000000ff000000ffffff00";
  const local = "2c0000000002000200" + "81" + "112233445566778899aabbcc" + "02" + codes([0, 1, 2, 3]) + "00";
  const shared = (p: number[]) => "2c0000000002000200" + "00" + "02" + codes(p) + "00";
  const made = (await sheetOf(bytes(head + local + shared([0, 0, 0, 0]) + shared([1, 2, 3, 1]) + "3b"), 200 * 1024))!;
  const text = Array.from(made.sheet, (b) => String.fromCharCode(b)).join("");
  const at = text.indexOf("PLTE") + 4;
  const colours = Array.from(made.sheet.subarray(at, text.indexOf("tRNS") - 8));
  // No colour, four of the first frame, then the shared red, green, blue and yellow.
  expect(colours.length / 3).toBe(9);
  expect(colours.slice(15)).toEqual([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 0]);
});

const DATA = (moves: Move[]): Data => ({ page: "https://wiki.supercombo.gg/w/Street_Fighter_6/Ryu", moves });

test("a_long_list_is_kept_in_records_of_a_size_that_moyo_takes", () => {
  const many = Array.from({ length: 400 }, (_, i): Move => ({ input: `5LP${i}`, name: "Jab", section: "Normals", notes: "é".repeat(120) }));
  const parts = split(DATA(many));
  expect(parts.length > 1 && parts.every((p) => new TextEncoder().encode(JSON.stringify(p)).length < 32_000)).toBe(true);
  expect(parts.flatMap((p) => p.moves).length).toBe(400);
  expect(/^[A-Za-z0-9._/-]+$/.test(keyOf("sf6", "E. Honda"))).toBe(true);
  expect(keyOf("sf6", "E. Honda") === keyOf("sf6", "E Honda")).toBe(false);
});

test("the_values_of_a_card_stay_under_what_moyo_takes", () => {
  const long: Move = { input: "5LP", name: "Jab", section: "Normals", pictures: ["a.png"], notes: "word ".repeat(2500), more: Array.from({ length: 60 }, (_, i) => [`Fact ${i}`, "x".repeat(150)] as [string, string]) };
  const props = propsOf(gameOf("sf6")!, "Ryu", long, []);
  expect(new TextEncoder().encode(JSON.stringify(props)).length <= 7600).toBe(true);
  expect([props.move.pictures, props.move.notes!.endsWith("…")]).toEqual([undefined, true]);
});

// The browser.

type Asked = { method: string; url: string };
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
/** A stand-in route answers with text alone: the head of a WebP file is text. */
const WEBP = "RIFF0000WEBPVP8 ";

/** The wiki's answers: its characters, a page of moves, and where a file is. */
function wiki(pages: Record<string, string>, video = false) {
  const asked: string[] = [];
  return {
    asked,
    network: {
      "GET https://srk.shib.live/api.php*": (request: Asked) => {
        const query = new URL(request.url).searchParams;
        asked.push(query.get("list") ?? query.get("prop") ?? "");
        const titles = (query.get("titles") ?? "").split("|");
        if (query.get("list") === "embeddedin") return { status: 200, body: { query: { embeddedin: Object.keys(pages).map((title) => ({ title })) } } };
        if (query.get("prop") === "revisions") return { status: 200, body: { query: { pages: titles.flatMap((title) => (pages[title] ? [{ title, revisions: [{ slots: { main: { content: pages[title] } } }] }] : [])) } } };
        const file = (title: string) => (video ? { url: `https://wiki.supercombo.gg/images/${title.slice(5)}.mp4`, mime: "video/mp4" } : { url: `https://wiki.supercombo.gg/images/${title.slice(5)}`, thumburl: "", mime: "image/png", width: 300, height: 200 });
        return { status: 200, body: { query: { pages: titles.map((title) => ({ title, imageinfo: [file(title)] })) } } };
      },
      "GET https://srk.shib.live/images/*": () => ({ status: 200, headers: { "content-type": "image/webp" }, body: WEBP }),
    },
  };
}

/** A value as Moyo gives it back: the keys of each object in the order of the alphabet. */
const sorted = (v: unknown): unknown => (Array.isArray(v) ? v.map(sorted) : typeof v === "object" && v !== null ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v);

type Shared = { title: string; text: string; facts: { name: string; value: string }[]; links: { text: string; url: string }[]; pictures?: string[]; component: string; props: CardProps };
function host(records = new Map<string, unknown>()) {
  const cards: Shared[] = [];
  return {
    cards,
    records,
    host: {
      handlers: {
        "ext.call": (data: unknown) => {
          const call = JSON.parse(String(data)) as { kind: string; collection?: string; key?: string; value?: unknown; from?: string; to?: string };
          const key = `${call.collection}/${call.key}`;
          if (call.kind === "get") return JSON.stringify(records.get(key) ?? null);
          if (call.kind === "put") records.set(key, sorted(call.value));
          if (call.kind === "remove") records.delete(key);
          if (call.kind === "list")
            return JSON.stringify(
              [...records]
                .filter(([k]) => k.startsWith(`${call.collection}/`))
                .map(([k, value]) => ({ key: k.slice(call.collection!.length + 1), value }))
                .filter((r) => (!call.from || r.key >= call.from) && (!call.to || r.key < call.to))
                .sort((a, b) => (a.key < b.key ? -1 : 1)),
            );
          return "null";
        },
        "ext.card": (data: unknown) => (cards.push(JSON.parse(String(data)) as Shared), "null"),
        "ext.chat": JSON.stringify("Ben"),
        "ext.done": "null",
        "ext.keys": "null",
        "ext.open": "null",
      },
    },
  };
}
const PAGES = { "Street Fighter 6/Ryu/Data": RYU, "Street Fighter 6/Ken/Data": HADOKEN("LP", "LP Hadoken", 16, "+1", "-7") };
const view = { width: 400, height: 900 };

test("the_first_start_shows_a_characters_moves_and_a_search_narrows_them", async () => {
  const { host: at, records } = host();
  const { network } = wiki(PAGES);
  const app = await open("./main.tsx", { ...view, host: at, network });
  // Ken comes first by the alphabet; the person picks Ryu.
  await app.waitFor("label:Character: Ken");
  await app.press("label:Character: Ken");
  await app.press("label:Ryu");
  await app.waitFor("text:Crouching Medium Kick");
  await app.type("label:Search the moves", "623");
  await app.waitFor("text:1 move");
  expect([app.shows("text:HP Shoryuken"), app.shows("text:Crouching Medium Kick"), app.shows("text:LP Hadoken")]).toEqual([true, false, false]);
  await app.waitUntil(() => JSON.stringify(records.get("state/last") ?? "").includes("Ryu"));
});

test("a_picked_game_joins_the_recent_ones_and_the_pane_opens_on_it_again", async () => {
  const at = host();
  const { network } = wiki({ ...PAGES, "The King of Fighters '97/Terry": TERRY });
  const app = await open("./main.tsx", { ...view, host: at.host, network });
  await app.waitFor("label:Character: Ken");
  await app.press("label:Game: Street Fighter 6");
  await app.type("label:Search the games", "kof97");
  await app.press("label:The King of Fighters '97");
  // Kept at the press, before the wiki answers.
  await app.waitUntil(() => JSON.stringify(at.records.get("state/last") ?? "").includes('"game":"kof97"'));
  await app.waitFor("label:Character: Terry");
  expect([app.shows("label:The King of Fighters '97, open now"), app.shows("label:Street Fighter 6")]).toEqual([true, true]);
  const again = await open("./main.tsx", { ...view, host: at.host, network });
  await again.waitFor("label:Game: The King of Fighters '97");
  await again.press("label:Street Fighter 6");
  await again.waitFor("label:Game: Street Fighter 6");
  await again.waitFor("label:Character: Ken");
});

/** A host that kept two recent games, The King of Fighters '97 last. */
function withTwo() {
  const kept = host();
  kept.records.set("state/last", { game: "kof97", who: { sf6: "Ryu", kof97: "Terry" }, recent: [{ id: "kof97", at: 2 }, { id: "sf6", at: 1 }], cast: { sf6: [{ id: "Ryu", at: 1 }], kof97: [{ id: "Terry", at: 2 }] } });
  return kept;
}
const TWO = { ...PAGES, "The King of Fighters '97/Terry": TERRY };
type LastKept = { game: string; who: Record<string, string>; recent: { id: string }[] };
const lastOf = (records: Map<string, unknown>) => ((l) => [l.game, l.who.sf6, l.who.kof97, l.recent.map((r) => r.id).join()])(records.get("state/last") as LastKept);

test("a_refresh_keeps_nothing_and_a_pick_keeps_what_was_picked_elsewhere", async () => {
  const at = withTwo();
  const app = await open("./main.tsx", { ...view, host: at.host, network: wiki(TWO).network });
  await app.waitFor("text:Updated just now");
  // The plus menu's sheet picks Street Fighter V meanwhile.
  at.records.set("state/last", { game: "sfv", who: { sf6: "Ken", kof97: "Terry", sfv: "Ryu" }, recent: [{ id: "sfv", at: 3 }, { id: "kof97", at: 2 }, { id: "sf6", at: 1 }] });
  await app.press("label:Fetch again");
  await app.waitFor("text:Updated just now");
  expect(lastOf(at.records)).toEqual(["sfv", "Ken", "Terry", "sfv,kof97,sf6"]);
  await app.press("label:Street Fighter 6");
  await app.waitUntil(() => lastOf(at.records)[0] === "sf6");
  // The character that the sheet picked shows, and a refresh leaves it.
  await app.waitFor("label:Character: Ken");
  await app.press("label:Fetch again");
  await app.waitFor("text:Updated just now");
  expect(lastOf(at.records)).toEqual(["sf6", "Ken", "Terry", "sf6,sfv,kof97"]);
  await app.waitFor("label:Street Fighter V");
});

test("a_record_that_could_not_be_read_or_that_a_newer_version_wrote_is_left_alone", async () => {
  const at = withTwo();
  const call = at.host.handlers["ext.call"];
  let failed = false;
  const broken = { ...at.host, handlers: { ...at.host.handlers, "ext.call": (data: unknown) => {
    if (!failed && String(data).includes('"last"') && String(data).includes('"get"')) {
      failed = true;
      throw new Error("The store is busy.");
    }
    return call(data);
  } } };
  const app = await open("./main.tsx", { ...view, host: broken, network: wiki(TWO).network });
  await app.waitFor("text:Updated just now");
  expect([failed, ...lastOf(at.records)]).toEqual([true, "kof97", "Ryu", "Terry", "kof97,sf6"]);
  const next = host(new Map<string, unknown>([["state/last", { game: "sf7", who: {}, recent: [{ id: "sf7", at: 1 }] }]]));
  const other = await open("./main.tsx", { ...view, host: next.host, network: wiki(TWO).network });
  await other.waitFor("text:Updated just now");
  expect(lastOf(next.records)[0]).toBe("sf7");
});

/** The wiki of `PAGES`, whose game page shows a portrait of Ryu alone. */
function withFaces() {
  const { network } = wiki(PAGES);
  let asked = 0;
  const api = network["GET https://srk.shib.live/api.php*"];
  return {
    asked: () => asked,
    network: { ...network, "GET https://srk.shib.live/api.php*": (request: Asked) => (new URL(request.url).searchParams.get("action") === "parse" ? (asked++, { status: 200, body: { parse: { text: CELL("Street_Fighter_6/Ryu", "Ryu.png") } } }) : api(request)) },
  };
}

test("the_characters_picked_last_stand_at_the_top_with_their_portraits", async () => {
  const at = host();
  const { network, asked } = withFaces();
  const app = await open("./main.tsx", { ...view, host: at.host, network });
  // The one that a new game opens on shows, and is no recent one until the person picks it. It has no portrait: its letter stands for it.
  await app.waitFor("label:Ken, open now");
  await app.waitFor("text:K");
  await app.press("label:Character: Ken");
  await app.press("label:Ryu");
  await app.waitFor("label:Ryu, open now");
  await app.waitFor("text:Crouching Medium Kick");
  expect(app.shows("label:Ken")).toBe(false);
  await app.press("label:Character: Ryu");
  await app.press("label:Ken");
  await app.waitFor("label:Ken, open now");
  await app.press("label:Ryu");
  await app.waitFor("label:Ryu, open now");
  const cast = () => (at.records.get("state/last") as { cast: Record<string, Recent[]> }).cast.sf6!.map((r) => r.id);
  await app.waitUntil(() => cast().join() === "Ryu,Ken");
  // The portraits are asked for once, and kept.
  await app.waitUntil(() => JSON.stringify(at.records.get("state/faces.sf6") ?? "").includes("Ryu.png"));
  const again = await open("./main.tsx", { ...view, host: at.host, network });
  await again.waitFor("label:Ryu, open now");
  await again.waitFor("text:Updated just now");
  expect([asked(), again.shows("label:Ken")]).toEqual([1, true]);
});

/** Records of a pane that was last on Ryu, his portrait kept `days` ago. */
const withKeptFace = (days: number, more: [string, unknown][] = []) =>
  host(new Map<string, unknown>([
    ["state/last", { game: "sf6", who: { sf6: "Ryu", sfv: "Ryu" }, recent: [{ id: "sf6", at: 2 }, { id: "sfv", at: 1 }], cast: { sf6: [{ id: "Ryu", at: 1 }], sfv: [{ id: "Ryu", at: 1 }] } }],
    ["state/fighters.sf6", [{ name: "Ryu", pages: ["Street Fighter 6/Ryu/Data"] }]],
    ["state/faces.sf6", { at: Date.now() - days * 24 * 3600_000, of: { Ryu: { file: "Ryu.png", width: 56, height: 56 } } }],
    ...more,
  ]));
const parsed = (text: string) => {
  const { network } = wiki({ ...PAGES, "Street Fighter V/Ryu": TERRY });
  const api = network["GET https://srk.shib.live/api.php*"];
  return { ...network, "GET https://srk.shib.live/api.php*": (request: Asked) => (new URL(request.url).searchParams.get("action") === "parse" ? { status: 200, body: { parse: { text } } } : api(request)) };
};
const facesKept = (records: Map<string, unknown>) => Object.keys((records.get("state/faces.sf6") as { of: object }).of);
const renewed = (records: Map<string, unknown>) => Date.now() - (records.get("state/faces.sf6") as { at: number }).at < 60_000;

test("old_portraits_are_renewed_and_none_is_lost_to_an_empty_page", async () => {
  const at = withKeptFace(8);
  const app = await open("./main.tsx", { ...view, host: at.host, network: parsed("<p>x</p>") });
  await app.waitFor("text:Updated just now");
  await app.waitUntil(() => renewed(at.records));
  expect([facesKept(at.records), app.shows("text:R")]).toEqual([["Ryu"], false]);
  // A character that the wiki added since comes with its portrait.
  const added = withKeptFace(8);
  const next = await open("./main.tsx", { ...view, host: added.host, network: parsed(CELL("Street_Fighter_6/Ryu", "Ryu.png") + CELL("Street_Fighter_6/Ken", "Ken.png")) });
  await next.waitFor("text:Updated just now");
  await next.waitUntil(() => renewed(added.records));
  expect(facesKept(added.records).sort()).toEqual(["Ken", "Ryu"]);
});

test("a_portrait_that_did_not_come_leaves_the_other_games_alone", async () => {
  const at = withKeptFace(0, [["state/faces.sfv", { at: Date.now(), of: { Ryu: { file: "RyuV.png", width: 56, height: 56 } } }]]);
  const app = await open("./main.tsx", { ...view, host: at.host, network: parsed("") });
  await app.waitFor("label:Ryu, open now");
  await app.failImages("*/Ryu.png");
  await app.waitFor("text:R");
  await app.press("label:Street Fighter V");
  await app.waitFor("label:Street Fighter V, open now");
  await app.waitFor("text:Updated just now");
  expect(app.shows("text:R")).toBe(false);
});

test("the_character_that_a_new_game_opened_on_can_be_picked", async () => {
  const at = host();
  const app = await open("./main.tsx", { ...view, host: at.host, network: wiki(PAGES).network });
  await app.waitFor("text:Updated just now");
  await app.press("label:Character: Ken");
  await app.press("label:Ken");
  await app.waitFor("text:Updated just now");
  await app.press("label:Character: Ken");
  await app.press("label:Ryu");
  await app.waitFor("label:Ryu, open now");
  expect(app.shows("label:Ken")).toBe(true);
});

test("a_wiki_that_gives_no_portrait_is_asked_again", async () => {
  const at = host();
  const app = await open("./main.tsx", { ...view, host: at.host, network: wiki(PAGES).network });
  await app.waitFor("text:Updated just now");
  await app.waitFor("text:K");
  expect(at.records.has("state/faces.sf6")).toBe(false);
});

test("a_narrow_pane_keeps_the_game_in_use_and_the_arrow", async () => {
  const at = host(new Map<string, unknown>([["state/last", { game: "sf6", who: { sf6: "Ryu" }, recent: ["st", "kof97", "scvi", "garou", "sf6"].map((id, i) => ({ id, at: 9 - i })) }]]));
  const app = await open("./main.tsx", { ...view, width: 260, host: at.host, network: wiki(PAGES).network });
  await app.waitFor("label:Street Fighter 6, open now");
  expect([app.shows("label:Super Street Fighter II Turbo"), app.shows("label:Garou: Mark of the Wolves"), app.shows("label:Game: Street Fighter 6")]).toEqual([true, false, true]);
  expect([columnsOf(ofRyu(), 260).length, columnsOf(ofRyu(), 360).length]).toEqual([2, 3]);
});

test("fast_presses_on_several_games_end_on_the_last_one", async () => {
  const at = withTwo();
  const app = await open("./main.tsx", { ...view, host: at.host, network: wiki(TWO).network });
  await app.waitFor("text:Updated just now");
  await app.press("label:Street Fighter 6");
  await app.press("label:The King of Fighters '97");
  await app.press("label:Street Fighter 6");
  await app.waitUntil(() => lastOf(at.records)[0] === "sf6");
  await app.waitFor("text:Updated just now");
  expect([app.shows("label:Street Fighter 6, open now"), lastOf(at.records)[3]]).toEqual([true, "sf6,kof97"]);
});

test("a_refresh_before_the_last_game_is_read_does_not_lose_it", async () => {
  const at = withTwo();
  let let_go = () => {};
  const held = new Promise<void>((r) => (let_go = r));
  const call = at.host.handlers["ext.call"];
  const slow = { ...at.host, handlers: { ...at.host.handlers, "ext.call": async (data: unknown) => (String(data).includes('"last"') && String(data).includes('"get"') && (await held), call(data)) } };
  const app = await open("./main.tsx", { ...view, host: slow, network: wiki(TWO).network });
  await app.host.send("refresh");
  let_go();
  await app.waitFor("label:Game: The King of Fighters '97");
  await app.waitFor("text:Updated just now");
  expect(lastOf(at.records)).toEqual(["kof97", "Ryu", "Terry", "kof97,sf6"]);
});

test("what_was_kept_shows_with_no_network", async () => {
  const kept = host();
  const [part] = split(DATA(ofRyu()));
  kept.records.set("state/last", { game: "sf6", who: { sf6: "Ryu" } });
  kept.records.set("state/fighters.sf6", [{ name: "Ryu", pages: ["Street Fighter 6/Ryu/Data"] }]);
  kept.records.set(`moves/${keyOf("sf6", "Ryu")}/0`, part);
  const app = await open("./main.tsx", { ...view, host: kept.host, network: {} });
  await app.waitFor("text:Crouching Medium Kick");
  await app.waitUntil(() => app.texts().some((t) => t.includes("out of reach")));
  expect(app.shows("text:Crouching Medium Kick")).toBe(true);
});

/** A host that kept Ryu's moves, an hour ago. */
function withRyu() {
  const kept = host();
  kept.records.set("state/last", { game: "sf6", who: { sf6: "Ryu" } });
  kept.records.set("state/fighters.sf6", [{ name: "Ryu", pages: ["Street Fighter 6/Ryu/Data"] }]);
  kept.records.set("state/order", [{ key: keyOf("sf6", "Ryu"), at: Date.now() - 3_600_000 }]);
  kept.records.set(`moves/${keyOf("sf6", "Ryu")}/0`, sorted(split(DATA(ofRyu()))[0]));
  return kept;
}
/** The wiki, whose pages of moves come as `answer` says. */
const wikiThat = (pages: Record<string, string>, answer: () => { status: number; body: unknown } | undefined, video = false) => {
  const { network } = wiki(pages, video);
  const api = network["GET https://srk.shib.live/api.php*"];
  return { ...network, "GET https://srk.shib.live/api.php*": (request: Asked) => (new URL(request.url).searchParams.get("prop") === "revisions" ? answer() : undefined) ?? api(request) };
};

test("the_same_moves_again_leave_the_open_move_and_its_video_alone", async () => {
  const app = await open("./main.tsx", { ...view, host: withRyu().host, network: wiki(PAGES, true).network });
  await app.waitFor("text:Updated just now");
  await app.press("text:Crouching Medium Kick");
  await app.waitFor("text:Play the video");
  await app.press("text:Play the video");
  await app.press("label:Fetch again");
  await app.waitFor("text:Updated just now");
  expect([app.shows("text:Play the video"), app.shows("text:Share with Ben")]).toEqual([false, true]);
});

test("a_move_that_the_wiki_adds_leaves_the_open_one_open", async () => {
  const app = await open("./main.tsx", { ...view, host: withRyu().host, network: wiki({ "Street Fighter 6/Ryu/Data": HADOKEN("MP", "MP Hadoken", 14, "+0", "-7") + RYU }).network });
  await app.waitFor("text:HP Hadoken");
  await app.press("text:HP Hadoken");
  await app.waitFor("text:MP Hadoken");
  expect([app.shows("text:47"), app.shows("text:51")]).toEqual([true, false]);
});

test("a_press_under_an_open_move_keeps_the_pressed_one_in_sight", async () => {
  const many = Array.from({ length: 30 }, (_, i) => `{{FrameData-SF6 | chara = Ryu | moveType = Special\n| input = 236${"LMH"[i % 3]}P\n| name = Move ${i}\n| startup = ${i + 1}\n| hitAdv = +1\n| notes = ${"A long note. ".repeat(160)}\n}}`).join("\n");
  const app = await open("./main.tsx", { ...view, host: withRyu().host, network: wiki({ "Street Fighter 6/Ryu/Data": many }).network });
  await app.waitFor("text:Move 2");
  await app.press("text:Move 1");
  await app.waitFor("text:Share with Ben");
  await app.scroll("text:Move 5", 900);
  await app.waitFor("text:Move 3");
  await app.press("text:Move 3");
  await app.waitUntil(() => app.shows("text:Share with Ben"));
  const at = app.layout("text:Move 3")!;
  expect(at.y > 0 && at.y < 500).toBe(true);
});

test("pictures_that_did_not_come_say_so_and_can_be_asked_again", async () => {
  let down = true;
  const { network } = wiki(PAGES);
  const api = network["GET https://srk.shib.live/api.php*"];
  const app = await open("./main.tsx", { ...view, host: withRyu().host, network: { ...network, "GET https://srk.shib.live/api.php*": (request: Asked) => (down && new URL(request.url).searchParams.get("prop") === "imageinfo" ? { status: 503, body: {} } : api(request)) } });
  await app.waitFor("text:Crouching Medium Kick");
  await app.press("text:Crouching Medium Kick");
  await app.waitFor("text:The pictures did not come.");
  down = false;
  await app.press("label:Fetch again");
  await app.waitFor("label:Crouching Medium Kick, its hitboxes");
});

test("a_wiki_that_says_no_is_told_from_one_out_of_reach_and_another_name_never_stands_over_kept_moves", async () => {
  const no = () => ({ status: 503, body: {} });
  const app = await open("./main.tsx", { ...view, host: withRyu().host, network: wikiThat(PAGES, no) });
  await app.waitUntil(() => app.texts().some((t) => t.includes("answered 503")));
  expect([app.shows("text:Crouching Medium Kick"), app.texts().some((t) => t.includes("out of reach")), app.texts().some((t) => t.includes("1 h ago"))]).toEqual([true, false, true]);
  // The wiki has lost Ryu's page, and Ken's does not come.
  const other = await open("./main.tsx", { ...view, host: withRyu().host, network: wikiThat({ "Street Fighter 6/Ken/Data": PAGES["Street Fighter 6/Ken/Data"] }, no) });
  await other.waitUntil(() => other.texts().some((t) => t.includes("answered 503")));
  await other.press("label:Fetch again");
  await other.waitFor("label:Character: Ken");
  expect(other.shows("text:Crouching Medium Kick")).toBe(false);
});

test("a_first_start_with_no_network_says_so_and_can_try_again", async () => {
  const app = await open("./main.tsx", { ...view, host: host().host, network: {} });
  await app.waitFor("text:The frame data did not come");
  expect(app.shows("text:Try again")).toBe(true);
});

test("a_shared_move_carries_its_picture_its_hitboxes_and_its_numbers", async () => {
  const at = host(new Map<string, unknown>([["state/last", { game: "sf6", who: { sf6: "Ryu" } }]]));
  const app = await open("./main.tsx", { ...view, host: at.host, network: wiki(PAGES).network });
  await app.waitFor("text:Crouching Medium Kick");
  await app.press("text:Crouching Medium Kick");
  await app.waitFor("text:Share with Ben");
  // Between the numbers and the notes: a move with many facts is shared with no scroll.
  expect(app.layout("text:Share with Ben")!.y < app.layout("text:Special, Super Art")!.y).toBe(true);
  expect(app.shows("label:Share in another chat")).toBe(true);
  await app.press("text:Share with Ben");
  await app.waitUntil(() => at.cards.length > 0);
  const card = at.cards[0]!;
  expect([card.title, card.text, card.component]).toEqual(["Ryu: Crouching Medium Kick", "Street Fighter 6 · 2MK", "move"]);
  expect(card.facts.map((f) => `${f.name} ${f.value}`)).toEqual(["Startup 8", "On hit +1", "On block -6", "Damage 500"]);
  expect(card.links).toEqual([{ text: "Ryu on SuperCombo", url: "https://wiki.supercombo.gg/w/Street_Fighter_6/Ryu" }]);
  const picture = `data:image/webp;base64,${btoa(WEBP)}`;
  expect([card.pictures, card.props.media?.map((m) => m.is), card.props.logo?.at]).toEqual([[picture, picture], ["move", "boxes"], 1]);
  // A picture that never loads leaves no empty frame.
  await app.failImages("*hitbox*");
  expect([app.shows("label:Crouching Medium Kick, its hitboxes"), app.shows("text:Share with Ben")]).toEqual([false, true]);
});

test("a_video_waits_for_its_play_button_and_its_card_links_it", async () => {
  const at = host(new Map<string, unknown>([["state/last", { game: "sf6", who: { sf6: "Ryu" } }]]));
  const app = await open("./main.tsx", { ...view, host: at.host, network: wiki(PAGES, true).network });
  await app.waitFor("text:Crouching Medium Kick");
  await app.press("text:Crouching Medium Kick");
  await app.waitFor("text:Play the video");
  await app.press("text:Share with Ben");
  await app.waitUntil(() => at.cards.length > 0);
  expect(at.cards[0]!.links[0]!.text).toBe("Play video");
  expect(at.cards[0]!.links[0]!.url.startsWith("https://srk.shib.live/images/")).toBe(true);
});

test("one_file_named_twice_is_one_picture_on_the_card", async () => {
  const at = host(new Map<string, unknown>([["state/last", { game: "sf6", who: { sf6: "Ryu" } }]]));
  const app = await open("./main.tsx", { ...view, host: at.host, network: wiki({ ...PAGES, "Street Fighter 6/Ryu/Data": RYU.replaceAll("SF6_Ryu_2mk_hitbox.png", "SF6_Ryu_2mk.png") }).network });
  await app.waitFor("text:Crouching Medium Kick");
  await app.press("text:Crouching Medium Kick");
  await app.press("text:Share with Ben");
  await app.waitUntil(() => at.cards.length > 0);
  expect(at.cards[0]!.props.media?.map((m) => m.is)).toEqual(["move"]);
});

test("the_plus_menus_sheet_adds_to_the_message", async () => {
  const at = host(new Map<string, unknown>([["state/last", { game: "sf6", who: { sf6: "Ryu" } }]]));
  const app = await open("./pick.tsx", { width: 480, height: 600, host: at.host, network: wiki(PAGES).network });
  await app.waitFor("text:Crouching Medium Kick");
  await app.press("text:Crouching Medium Kick");
  await app.waitFor("text:Add to the message");
});

test("the_character_picked_last_comes_first_even_when_it_was_a_recent_one", async () => {
  const at = host(new Map<string, unknown>([["state/last", { game: "sf6", who: { sf6: "Ryu" }, recent: [{ id: "sf6", at: 1 }], cast: { sf6: [{ id: "Ryu", at: 3 }, { id: "Ken", at: 2 }] } }]]));
  const app = await open("./main.tsx", { ...view, host: at.host, network: wiki(PAGES).network });
  await app.waitFor("text:Updated just now");
  const left = (name: string) => app.layout(`label:${name}`)!.x;
  expect(left("Ryu, open now") < left("Ken")).toBe(true);
  await app.press("label:Character: Ryu");
  await app.press("text:Ken");
  await app.waitFor("label:Ken, open now");
  expect(left("Ken, open now") < left("Ryu")).toBe(true);
  await app.waitUntil(() => JSON.stringify((at.records.get("state/last") as { cast: Record<string, { id: string }[]> }).cast.sf6!.map((r) => r.id)) === '["Ken","Ryu"]');
});

test("a_game_from_the_list_asks_for_its_character", async () => {
  const at = host(new Map<string, unknown>([["state/last", { game: "sf6", who: { sf6: "Ryu" }, recent: [{ id: "sf6", at: 1 }], cast: { sf6: [{ id: "Ryu", at: 3 }] } }]]));
  const app = await open("./main.tsx", { ...view, host: at.host, network: wiki({ ...PAGES, "The King of Fighters '97/Terry": TERRY }).network });
  await app.waitFor("text:Updated just now");
  await app.press("label:Game: Street Fighter 6");
  await app.type("label:Search the games", "kof97");
  await app.press("label:The King of Fighters '97");
  await app.waitFor("label:Search the characters");
  await app.waitFor("text:Terry");
  // No character was picked there yet: the game asks again, and a recent game that has one opens on it.
  await app.press("label:Street Fighter 6");
  await app.waitFor("text:Crouching Medium Kick");
  expect(app.shows("label:Search the characters")).toBe(false);
  await app.press("label:The King of Fighters '97");
  await app.waitFor("label:Search the characters");
  await app.press("text:Terry");
  await app.waitFor("text:Power Wave");
});

test("a_pick_of_what_already_shows_is_kept_over_what_another_view_picked", async () => {
  const cast = [{ id: "Ryu", at: 3 }, { id: "Ken", at: 2 }];
  const at = host(new Map<string, unknown>([["state/last", { game: "sf6", who: { sf6: "Ryu" }, recent: [{ id: "sf6", at: 1 }], cast: { sf6: cast } }]]));
  const app = await open("./main.tsx", { ...view, host: at.host, network: wiki(PAGES).network });
  await app.waitFor("text:Updated just now");
  at.records.set("state/last", { game: "sfv", who: { sf6: "Ken" }, recent: [{ id: "sfv", at: 9 }, { id: "sf6", at: 1 }], cast: { sf6: [...cast].reverse() } });
  await app.press("label:Ryu, open now");
  const kept = () => at.records.get("state/last") as { game: string; who: Record<string, string>; recent: Recent[]; cast: Record<string, Recent[]> };
  await app.waitUntil(() => kept().game === "sf6");
  expect([kept().who.sf6, kept().recent.map((r) => r.id).join(), kept().cast.sf6!.map((r) => r.id).join()]).toEqual(["Ryu", "sf6,sfv", "Ryu,Ken"]);
});

// The card.

test("long_names_and_values_stay_inside_a_narrow_card", async () => {
  const move: Move = { input: "Hold any two punch buttons then release", name: "Hadoken", section: "", startup: "26(31)", block: "-18(-22)", damage: "1000(850)", more: [["Drive Rush cancel, on block", "+99"]] };
  for (const width of [280, 330, 519, 560]) {
    const props = propsOf(gameOf("sf6")!, "E. Honda the very long", move, []);
    const app = await open("./card.tsx", { width, height: 480, host: { params: { props: { ...props, game: "The King of Fighters 2002" }, pictures: [] }, handlers: { "ext.size": "null" } }, network: {} });
    await app.waitFor("text:Hadoken");
    await app.press("label:Show more");
    await app.waitFor("text:+99");
    for (const text of [move.input, "1000(850)", "-18(-22)", "+99"]) {
      const at = app.layout(`text:${text}`)!;
      expect([text, at.x >= 0 && at.x + at.width <= width - 11 && at.width > 20]).toEqual([text, true]);
    }
    // The name keeps its line, whatever stands in the corner.
    expect(app.layout("text:Hadoken")!.height < 40).toBe(true);
  }
});

test("a_card_takes_four_pictures_with_the_portrait_and_the_logo", () => {
  const [move, boxes] = [{ is: "move", width: 9, height: 9, at: 0 }, { is: "boxes", width: 9, height: 9, at: 1 }] as const;
  expect(together({ pictures: ["m", "b"], media: [move, boxes] }, "face", "logo")).toEqual({ pictures: ["m", "b", "face", "logo"], media: [move, boxes], face: 2, logo: 3 });
  // A moving GIF brings its still and its sheet: with hitboxes too, the still stays out.
  const gifs = { pictures: ["still", "sheet", "b"], media: [{ ...move, at: 1, ms: [50, 50] }, { ...boxes, at: 2 }] };
  const five = together(gifs, "face", "logo");
  expect([five.pictures, five.media.map((m) => five.pictures[m.at]), five.face, five.logo]).toEqual([["b", "sheet", "face", "logo"], ["sheet", "b"], 2, 3]);
  expect(together(gifs, undefined, "logo").pictures).toEqual(["still", "sheet", "b", "logo"]);
  expect(together({ pictures: [], media: [] })).toEqual({ pictures: [], media: [] });
});

test("the_card_has_the_move_at_the_left_and_whose_it_is_at_the_right", async () => {
  const picture = `data:image/png;base64,${PNG}`;
  const props = propsOf(gameOf("sf6")!, "Ryu", ofRyu()[0]!, [{ is: "move", width: 300, height: 200, at: 0 }], { face: { file: "x.png", width: 56, height: 56, at: 1 }, logo: { width: 9, height: 9, cut: [0, 0, 9, 9], at: 2 }, count: 3 });
  for (const width of [330, 620]) {
    const app = await open("./card.tsx", { width, height: 480, host: { params: { props, pictures: [picture, picture, picture] }, handlers: { "ext.size": "null" } }, network: {} });
    await app.waitFor("text:2MK");
    const [name, face, logo] = ["text:Crouching Medium Kick", "label:Ryu", "label:Street Fighter 6"].map((at) => app.layout(at)!);
    expect([name!.x < face!.x, face!.x < logo!.x, face!.height === logo!.height, face!.y === logo!.y, logo!.x + logo!.width <= width]).toEqual([true, true, true, true, true]);
    // The picture says the character's name: its text waits under "Show more".
    expect(app.shows("text:Ryu")).toBe(false);
    await app.press("label:Show more");
    await app.waitFor("text:Ryu · Street Fighter 6");
  }
});

test("a_card_whose_picture_did_not_come_shows_no_other_in_its_place", async () => {
  const picture = `data:image/png;base64,${PNG}`;
  const props = { ...propsOf(gameOf("sf6")!, "Ryu", ofRyu()[0]!, [{ is: "move", width: 300, height: 200, at: 0 }, { is: "boxes", width: 300, height: 200, at: 1 }], { logo: { width: 9, height: 9, cut: [0, 0, 9, 9], at: 2 }, count: 3 }) };
  const app = await open("./card.tsx", { width: 560, height: 480, host: { params: { props, pictures: [picture, picture] }, handlers: { "ext.size": "null" } }, network: {} });
  await app.waitFor("text:2MK");
  expect([app.shows("text:Hitboxes"), app.shows("text:Street Fighter 6")]).toEqual([false, true]);
  const whole = await open("./card.tsx", { width: 560, height: 480, host: { params: { props, pictures: [picture, picture, picture] }, handlers: { "ext.size": "null" } }, network: {} });
  await whole.waitFor("text:Hitboxes");
  expect([whole.shows("label:Street Fighter 6"), whole.shows("text:Street Fighter 6")]).toEqual([true, false]);
});

for (const width of [330, 480, 560])
  test(`the_card_shows_the_move_and_opens_the_rest_${width}`, async () => {
    const heights: number[] = [];
    const [kick] = ofRyu();
    const props = propsOf(gameOf("sf6")!, "Ryu", kick!, [{ is: "move", width: 300, height: 200, at: 0 }, { is: "boxes", width: 300, height: 200, at: 1 }]);
    const picture = `data:image/png;base64,${PNG}`;
    const app = await open("./card.tsx", { width, height: 480, host: { params: { props, pictures: [picture, picture] }, handlers: { "ext.size": (data: unknown) => (heights.push((JSON.parse(String(data)) as { height: number }).height), "null") } }, network: {} });
    for (const text of ["Ryu", "Street Fighter 6", "Crouching Medium Kick", "2MK", "Startup", "+1", "-6"]) await app.waitFor(`text:${text}`);
    await app.waitUntil(() => heights.length > 0);
    const closed = heights.at(-1)!;
    expect([app.shows("text:Special, Super Art"), app.shows("text:SuperCombo wiki, CC BY-SA 4.0")]).toEqual([false, false]);
    await app.press("label:Show more");
    await app.waitFor("text:Special, Super Art");
    await app.waitFor("text:SuperCombo wiki, CC BY-SA 4.0");
    await app.waitUntil(() => heights.at(-1)! > closed);
    await app.press("text:Hitboxes");
    await app.waitFor("text:Picture");
  });
