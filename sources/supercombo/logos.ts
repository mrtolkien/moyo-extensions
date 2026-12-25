// The games' logos, as files of the SuperCombo wiki (2026-12-25): its small copy where it has one. A game that is not here has no logo there,
// but a cover or nothing, and shows its name.
import { HOST } from "./api";
import type { Game } from "./games";
import type { Logo } from "./moves";

type File = Logo & {
  file: string;
  /** A GIF that turns: its first picture alone is drawn. */
  moving?: boolean;
};

const LOGOS: Record<string, File> = {
  sf6: { file: "thumb/4/42/SF6_Logo.png/320px-SF6_Logo.png", width: 320, height: 219, cut: [20, 24, 275, 173] },
  avg2: { file: "thumb/0/08/Avg2_Logo.png/320px-Avg2_Logo.png", width: 320, height: 180, cut: [5, 18, 311, 144] },
  ab: { file: "9/93/AB_logo.png", width: 299, height: 123, cut: [0, 0, 299, 123] },
  al: { file: "thumb/5/5e/Avatar_Legends_Logo.png/320px-Avatar_Legends_Logo.png", width: 320, height: 213, cut: [0, 0, 320, 213] },
  cfe: { file: "thumb/a/a8/Cfelogo.png/320px-Cfelogo.png", width: 320, height: 193, cut: [0, 0, 320, 193] },
  cvs2: { file: "thumb/0/0a/CapVSsnk2_Logo.png/320px-CapVSsnk2_Logo.png", width: 320, height: 221, cut: [3, 0, 315, 220] },
  vsav: { file: "thumb/a/a8/VSAV-Logo.png/320px-VSAV-Logo.png", width: 320, height: 161, cut: [0, 0, 320, 161] },
  dd: { file: "thumb/1/1e/Double_Dragon_Logo.png/320px-Double_Dragon_Logo.png", width: 320, height: 115, cut: [0, 0, 320, 115] },
  dm: { file: "thumb/8/8e/Dm_title.png/320px-Dm_title.png", width: 320, height: 187, cut: [6, 36, 308, 104] },
  ff2: { file: "f/fe/Fatalfury2logo.gif", width: 255, height: 183, cut: [2, 5, 253, 178] },
  ffs: { file: "9/99/Fatfuryspecialogo.png", width: 250, height: 237, cut: [7, 4, 238, 229] },
  garou: { file: "thumb/f/f3/MOTW_Logo.png/320px-MOTW_Logo.png", width: 320, height: 107, cut: [0, 0, 320, 107] },
  hnk: { file: "thumb/d/db/HNK_Logo.png/320px-HNK_Logo.png", width: 320, height: 112, cut: [0, 0, 320, 112] },
  invs: { file: "thumb/8/8f/INVS_Logo_White.png/320px-INVS_Logo_White.png", width: 320, height: 180, cut: [9, 45, 308, 81] },
  hftf: { file: "2/2e/Jojoban-logo.gif", width: 212, height: 144, cut: [0, 11, 212, 124] },
  ki2013: { file: "thumb/8/83/KI2013_Logo.png/320px-KI2013_Logo.png", width: 320, height: 214, cut: [22, 46, 277, 146] },
  mvc2: { file: "9/96/Mvc2_logo.gif", width: 250, height: 136, cut: [4, 5, 243, 128] },
  mk1: { file: "thumb/7/73/MK1_Logo.png/320px-MK1_Logo.png", width: 320, height: 180, cut: [1, 44, 319, 92] },
  mkx: { file: "2/2f/Mkx-logo.png", width: 250, height: 125, cut: [0, 0, 250, 125] },
  nasb2: { file: "thumb/f/f4/NASB2_Logo.png/320px-NASB2_Logo.png", width: 320, height: 320, cut: [0, 36, 320, 245] },
  vhunt: { file: "thumb/6/69/VHUNT_Logo.png/320px-VHUNT_Logo.png", width: 320, height: 160, cut: [0, 0, 320, 160] },
  nm: { file: "a/a7/Ninjamasterssm.gif", width: 257, height: 126, cut: [1, 1, 255, 125] },
  ps: { file: "thumb/e/e0/Pswordlogo.png/320px-Pswordlogo.png", width: 320, height: 224, cut: [23, 16, 273, 192] },
  pokken: { file: "2/24/PTDX_Logo.png", width: 300, height: 160, cut: [19, 16, 262, 131] },
  pj: { file: "thumb/a/a4/ProjectJustice.png/320px-ProjectJustice.png", width: 320, height: 181, cut: [0, 0, 320, 181] },
  pplus: { file: "thumb/b/b2/ProjectPlusLogo.png/320px-ProjectPlusLogo.png", width: 320, height: 52, cut: [38, 0, 248, 52] },
  rotd: { file: "9/98/Rotdlogo.gif", width: 296, height: 303, cut: [6, 10, 281, 281], moving: true },
  rbff: { file: "7/7e/Rbfflogo.png", width: 280, height: 224, cut: [16, 20, 248, 183] },
  rbffs: { file: "8/8c/Rbffslogo.gif", width: 284, height: 178, cut: [0, 0, 284, 178] },
  rt: { file: "1/14/RT_Logo_Small.png", width: 256, height: 256, cut: [3, 19, 250, 234] },
  svc: { file: "thumb/5/58/Svclogo.png/320px-Svclogo.png", width: 320, height: 112, cut: [2, 16, 313, 87] },
  scvi: { file: "thumb/b/ba/SCVI_Transparent.png/320px-SCVI_Transparent.png", width: 320, height: 85, cut: [2, 2, 316, 80] },
  sfa: { file: "thumb/b/bb/StreetfighterAlpha1.png/320px-StreetfighterAlpha1.png", width: 320, height: 180, cut: [35, 0, 252, 179] },
  sfa2: { file: "0/00/SFA2_logo_main.png", width: 250, height: 141, cut: [33, 0, 173, 139] },
  sfex2: { file: "thumb/b/b2/SFEX2Plogo.png/320px-SFEX2Plogo.png", width: 320, height: 219, cut: [2, 3, 315, 211] },
  sf32i: { file: "thumb/2/28/2ndimpacttitle.png/320px-2ndimpacttitle.png", width: 320, height: 187, cut: [14, 8, 292, 138] },
  sf33s: { file: "3/3e/3s_logo.gif", width: 290, height: 159, cut: [0, 0, 290, 159] },
  sf3ng: { file: "thumb/5/57/SF3NG_Title_Screen.png/320px-SF3NG_Title_Screen.png", width: 320, height: 187, cut: [20, 4, 280, 152] },
  sfivr: { file: "b/b2/SFIVR-Header.png", width: 304, height: 114, cut: [6, 5, 292, 108] },
  sfv: { file: "thumb/2/25/SFV-logo.png/320px-SFV-logo.png", width: 320, height: 259, cut: [7, 11, 307, 232] },
  sfxt: { file: "thumb/8/85/SFxTLogo.png/320px-SFxTLogo.png", width: 320, height: 131, cut: [3, 0, 315, 128] },
  melee: { file: "thumb/4/48/SSBM_Logo.png/320px-SSBM_Logo.png", width: 320, height: 158, cut: [8, 5, 310, 139] },
  ssbu: { file: "thumb/7/7e/SSBU_Logo.png/320px-SSBU_Logo.png", width: 320, height: 120, cut: [2, 0, 318, 120], light: true },
  st: { file: "thumb/0/09/Ssf2turbologo.png/320px-Ssf2turbologo.png", width: 320, height: 165, cut: [14, 7, 292, 151] },
  t3: { file: "thumb/4/45/T3_Logo.png/320px-T3_Logo.png", width: 320, height: 192, cut: [0, 0, 320, 192] },
  t5: { file: "thumb/a/a7/T5logo.webp/320px-T5logo.webp.png", width: 320, height: 124, cut: [0, 0, 320, 124] },
  t5dr: { file: "thumb/b/b1/T5dr_logo.png/320px-T5dr_logo.png", width: 320, height: 127, cut: [0, 0, 320, 127] },
  kof96: { file: "thumb/8/89/Kof96logo.png/320px-Kof96logo.png", width: 320, height: 160, cut: [15, 12, 292, 138] },
  kof97: { file: "thumb/b/bf/Kof97logo.png/320px-Kof97logo.png", width: 320, height: 220, cut: [9, 37, 303, 146] },
  kof99: { file: "f/f4/KOF99_Logo.png", width: 304, height: 151, cut: [0, 0, 301, 151] },
  kof2000: { file: "thumb/e/ed/King_of_Fighters_2000_Logo_1_a.png/320px-King_of_Fighters_2000_Logo_1_a.png", width: 320, height: 236, cut: [13, 32, 295, 154] },
  kof2002: { file: "thumb/2/27/King_of_Fighters_2002_Logo.png/320px-King_of_Fighters_2002_Logo.png", width: 320, height: 91, cut: [0, 0, 320, 91] },
  kof2003: { file: "thumb/6/64/King_of_Fighters_2003_Logo_1_a.png/320px-King_of_Fighters_2003_Logo_1_a.png", width: 320, height: 188, cut: [2, 2, 316, 184] },
  umvc3: { file: "3/3b/UMvC3Logo.png", width: 217, height: 151, cut: [10, 10, 197, 131] },
  sfiv: { file: "6/69/USFIV-Header.png", width: 300, height: 169, cut: [25, 12, 253, 142] },
  ww7: { file: "thumb/7/7e/WW7_logo.png/320px-WW7_logo.png", width: 320, height: 177, cut: [0, 0, 320, 177] },
  cota: { file: "thumb/1/19/Xmcota.jpg/320px-Xmcota.jpg", width: 320, height: 232, cut: [20, 20, 280, 190] },
};

export type LogoFile = Logo & { url: string; moving: boolean };
export function logoOf(game: Game): LogoFile | undefined {
  const found = LOGOS[game.id];
  if (!found) return undefined;
  const { file, moving, ...logo } = found;
  return { ...logo, url: `https://${HOST}/images/${file}`, moving: !!moving };
}
