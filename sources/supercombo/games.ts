// The games of the wiki whose moves have numbers in its templates (2026-12-25): their name, how the wiki's pages start, and the
// templates that hold their frame data. A character's pages are found through those templates, so a new character comes with no new version.
// Left out: a game whose tables were made by hand, and one where fewer than one move in ten has a startup or an advantage.
export type Game = {
  id: string;
  name: string;
  /** What its pages' titles start with, before the first `/`. */
  prefix: string;
  templates: string[];
  /** Its characters' first page shows moves of the frame data's page, with their pictures or videos. */
  overview?: boolean;
  /** Its name where only a few letters fit, for a game with no logo. */
  short?: string;
  /** The page that shows its characters' portraits, when its own does not. */
  faces?: string;
  /** The share of a portrait's height that the character's name takes, at its foot. */
  caption?: number;
  /** Other names that a person types: "sf6", "3s", "marvel 2". */
  also?: string;
};

const game = (id: string, name: string, templates: string, more: { prefix?: string; also?: string; overview?: boolean; short?: string; faces?: string; caption?: number } = {}): Game => ({ id, name, prefix: more.prefix ?? name, templates: templates.split(" "), ...(more.also ? { also: more.also } : {}), ...(more.short ? { short: more.short } : {}), ...(more.overview ? { overview: true } : {}), ...(more.faces ? { faces: more.faces } : {}), ...(more.caption ? { caption: more.caption } : {}) });

export const GAMES: Game[] = [
  game("sf6", "Street Fighter 6", "FrameData-SF6"),
  game("avg2", "Advanced V.G. 2", "AttackData-AVG2"),
  game("ab", "Asura Buster", "AttackData-AB AttackData-Simple", { prefix: "Asura Buster: Eternal Warriors", caption: 0.24 }),
  game("al", "Avatar Legends", "FrameData-AL"),
  game("cfe", "Capcom Fighting Evolution", "AttackData-CFE", { also: "capcom fighting jam" }),
  game("cvs2", "Capcom vs. SNK 2", "AttackData-CvS2", { prefix: "Capcom vs SNK 2", also: "cvs2" }),
  game("dt", "Daraku Tenshi", "AttackData-DT", { prefix: "Daraku Tenshi: The Fallen Angels", also: "fallen angels", short: "DT" }),
  game("vsav", "Darkstalkers 3", "AttackData-VSav", { also: "vsav vs3 vampire savior" }),
  game("dd", "Double Dragon", "AttackData-DDNG", { also: "neo geo" }),
  game("dm", "Dragoon Might", "AttackData-DM"),
  game("ff2", "Fatal Fury 2", "AttackData-FF2", { faces: "Fatal Fury Special" }),
  game("ffs", "Fatal Fury Special", "AttackData-FFS"),
  game("garou", "Garou: Mark of the Wolves", "AttackData-Garou", { also: "garou motw" }),
  game("gg2k", "Giant Gram 2000", "AttackData-GG2K", { short: "Giant Gram" }),
  game("hnk", "Hokuto no Ken", "AttackData-HNK", { also: "fist of the north star" }),
  game("invs", "Invincible VS", "FrameData-INVS", { prefix: "INVS" }),
  game("hftf", "JoJo's Bizarre Adventure: Heritage for the Future", "AttackData-HFTF", { also: "hftf jojo" }),
  game("ki1", "Killer Instinct (1994)", "FrameData-KI1", { prefix: "Killer Instinct", short: "KI 1994" }),
  game("ki2013", "Killer Instinct (2013)", "AttackData-KI2013", { also: "ki" }),
  game("mvc2", "Marvel vs. Capcom 2", "AttackData-MVSC2", { prefix: "Marvel vs Capcom 2", also: "mvc2 mahvel" }),
  game("mk1", "Mortal Kombat 1", "FrameData-MK1", { also: "mk1" }),
  game("mk11", "Mortal Kombat 11", "AttackData-MK11", { also: "mk11", short: "MK 11" }),
  game("mkx", "Mortal Kombat X", "FrameData-MKX", { also: "mkx mk10" }),
  game("nasb", "Nickelodeon All-Star Brawl", "AttackData-NASB", { short: "NASB" }),
  game("nasb2", "Nickelodeon All-Star Brawl 2", "AttackData-NickBrawl2"),
  game("vhunt", "Night Warriors: Darkstalkers' Revenge", "AttackData-VHUNT", { also: "vampire hunter" }),
  game("nm", "Ninja Master's", "AttackData-NinjaMas", { prefix: "Ninja Masters", also: "ninja masters" }),
  game("ps", "Plasma Sword", "AttackData-PS", { also: "star gladiator 2" }),
  game("pokken", "Pokkén Tournament DX", "AttackData-Pokken", { prefix: "Pokken Tournament DX", also: "pokken" }),
  game("pj", "Project Justice", "AttackData-PJ", { also: "rival schools 2" }),
  game("pplus", "Project+", "AttackData-P+", { also: "smash brawl project m" }),
  game("rotd", "Rage of the Dragons", "AttackData-ROTD", { prefix: "Rage of The Dragons" }),
  game("rbff", "Real Bout Fatal Fury", "AttackData-FFS"),
  game("rbffs", "Real Bout Fatal Fury Special", "AttackData-RBFFS"),
  game("rt", "Rising Thunder", "AttackData-RT"),
  game("scvi", "Soulcalibur VI", "AttackData-SCVI", { overview: true, also: "sc6 soul calibur 6" }),
  game("sf3ng", "Street Fighter III: New Generation", "AttackData-NG", { prefix: "Street Fighter 3: New Generation", also: "street fighter 3 sf3" }),
  game("sf32i", "Street Fighter III: 2nd Impact", "AttackData-2I AttackData-3S", { prefix: "Street Fighter 3: 2nd Impact", also: "street fighter 3 sf3" }),
  game("sf33s", "Street Fighter III: 3rd Strike", "AttackData-3S", { prefix: "Street Fighter 3: 3rd Strike", also: "street fighter 3 sf3 3s third strike" }),
  game("sfiv", "Ultra Street Fighter IV", "FrameData-USFIV", { also: "usfiv sf4 usf4 street fighter 4" }),
  game("sfivr", "Street Fighter IV Remix", "AttackData-SFIVR", { also: "street fighter 4" }),
  game("sfv", "Street Fighter V", "AttackData-SFV", { also: "sfv street fighter 5 sf5" }),
  game("sfa", "Street Fighter Alpha", "AttackData-Alpha2", { also: "sfa1 zero" }),
  game("sfa2", "Street Fighter Alpha 2", "AttackData-SFA2", { also: "sfa2 zero 2" }),
  game("sfex2", "Street Fighter EX2 Plus", "AttackData-EX2PLUS"),
  game("sfxt", "Street Fighter X Tekken", "AttackData-SFxT", { also: "sfxt cross tekken" }),
  game("st", "Super Street Fighter II Turbo", "AttackData-SSF2T", { prefix: "Super Street Fighter 2 Turbo", also: "ssf2t street fighter 2 sf2 st" }),
  game("melee", "Super Smash Bros. Melee", "AttackData-SSBM", { prefix: "SSBM", also: "melee ssbm" }),
  game("ssbu", "Super Smash Bros. Ultimate", "AttackDataGround-SSBU AttackDataAir-SSBU", { prefix: "SSBU", also: "ssbu" }),
  game("svc", "SNK vs. Capcom: SVC Chaos", "AttackData-SVC", { prefix: "SvC Chaos: SNK Vs Capcom", also: "svc" }),
  game("t3", "Tekken 3", "AttackData-T3", { also: "tk3" }),
  game("t5", "Tekken 5", "AttackData-T3", { also: "tk5" }),
  game("t5dr", "Tekken 5: Dark Resurrection", "AttackData-T3"),
  game("kof96", "The King of Fighters '96", "AttackData-KOF96 AttackData-Alpha2", { also: "kof96 kof" }),
  game("kof97", "The King of Fighters '97", "AttackData-KOF97", { also: "kof97 kof" }),
  game("kof99", "The King of Fighters '99", "AttackData-KOF99", { also: "kof99 kof" }),
  game("kof2000", "The King of Fighters 2000", "AttackData-KOF02", { also: "kof2000 kof00 kof" }),
  game("kof2002", "The King of Fighters 2002", "AttackData-KOF02", { also: "kof2002 kof02 kof" }),
  game("kof2003", "The King of Fighters 2003", "AttackData-KoF03", { also: "kof2003 kof03 kof" }),
  game("tk", "Thrill Kill", "AttackData-TK", { short: "Thrill Kill" }),
  game("ten", "Tuff E Nuff", "AttackData-TEN", { short: "Tuff E Nuff" }),
  game("umvc3", "Ultimate Marvel vs. Capcom 3", "AttackData-UMVC3 FrameData-UMVC3", { prefix: "UMVC3", also: "umvc3 mvc3" }),
  game("umvc3ce", "UMVC3: Community Edition", "AttackData-UMVC3 FrameData-UMVC3:CE", { prefix: "UMVC3:CE", also: "mvc3 ultimate marvel vs capcom 3", short: "MVC3 CE" }),
  game("ww7", "Waku Waku 7", "AttackData-WW7"),
  game("cota", "X-Men: Children of the Atom", "AttackData-XCOTA", { also: "cota xmcota" }),
].sort((a, b) => Number(b.id === "sf6") - Number(a.id === "sf6") || (a.name < b.name ? -1 : 1));

export const gameOf = (id: string | undefined): Game | undefined => GAMES.find((g) => g.id === id);

/** A character and the pages that hold its moves. */
export type Fighter = { name: string; pages: string[] };

/** Pages about the game, beside its characters', and those that try something out. */
const NO_FIGHTER = /^(assists|game systems?|system|mechanics|strikers|skills|characters|terminology|controls|glossary|stages|test\d*|new ?movelist ?example)$/i;

/** The characters among the wiki's pages `titles` that hold the game's templates. Another game may use the same templates: its pages start otherwise. */
export function fightersOf(game: Game, titles: string[]): Fighter[] {
  const found = new Map<string, string[]>();
  for (const title of [...new Set(titles)]) {
    const [prefix, name, ...rest] = title.split("/");
    if (prefix !== game.prefix || !name || NO_FIGHTER.test(name) || rest.length > 1 || /^(strategy|introduction|combos?|matchups?|20\d\d)$/i.test(rest[0] ?? "")) continue;
    found.set(name, [...(found.get(name) ?? []), title]);
  }
  return [...found].map(([name, pages]) => ({ name, pages: pages.sort() })).sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
}
