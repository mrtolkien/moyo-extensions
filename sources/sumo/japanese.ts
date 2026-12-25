// The cards' words in the two languages: a link to the site's Japanese pages gives a Japanese card, one to its English pages an English
// one. The site's open answers name the moves, the ranks and the tournament in Japanese; the rest of the Japanese words are here.

export type Lang = "en" | "ja";

const DIGITS = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];

/** 17 as `十七`, for the numbers under 100. */
export const kanji = (n: number): string => (n < 10 ? DIGITS[n]! : `${n < 20 ? "" : DIGITS[Math.floor(n / 10)]}十${DIGITS[n % 10]}`);

/** The days of a tournament have names: its first, its eighth in the middle, and its last. */
export const dayName = (day: number): string => ({ 1: "初日", 8: "中日", 15: "千秋楽" })[day] ?? `${kanji(day)}日目`;

/** `2026-07-18` as `令和8年7月18日`, as the site writes its days. */
export function dateName(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return year && month && day ? `令和${year - 2018}年${month}月${day}日` : "";
}

export const DIVISIONS: Record<string, string> = { Makuuchi: "幕内", Juryo: "十両", Makushita: "幕下", Sandanme: "三段目", Jonidan: "序二段", Jonokuchi: "序ノ口" };

const TITLES: Record<string, string> = { Yokozuna: "横綱", Ozeki: "大関", Sekiwake: "関脇", Komusubi: "小結" };

/** A rank of the top division: `横綱`, `前頭筆頭` for the first maegashira, `前頭十七`. */
export const rankName = (rank: string, number: number): string => TITLES[rank] ?? `前頭${number === 1 ? "筆頭" : kanji(number)}`;

/** The prefectures in the order of their official numbers, which the site gives as `pref_id`. */
const PREFECTURES =
  "北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県".split(
    " ",
  );

const COUNTRIES: Record<string, string> = {
  Mongolia: "モンゴル",
  Russia: "ロシア",
  Georgia: "ジョージア",
  Ukraine: "ウクライナ",
  Kazakhstan: "カザフスタン",
  Bulgaria: "ブルガリア",
  Estonia: "エストニア",
  Hungary: "ハンガリー",
  Brazil: "ブラジル",
  China: "中国",
  Philippines: "フィリピン",
  Egypt: "エジプト",
};

/** A wrestler's home, in the site's English word where this file has no other. */
export const homeName = (id: number | string | undefined, english: string): string => PREFECTURES[Number(id) - 1] ?? COUNTRIES[english] ?? english;

/** The words that the views write themselves. */
export const WORDS = {
  en: {
    show: "Show results",
    hide: "Hide results",
    matches: "The matches",
    ranks: "The ranks",
    east: "East",
    west: "West",
    versus: "vs",
    playoff: "Playoff",
    none: "The matches are not out yet. Send the link again once they are, to see them here.",
    tabs: ["Final bouts", "Middle", "Opening"],
  },
  ja: {
    show: "結果を表示",
    hide: "結果を隠す",
    matches: "取組",
    ranks: "番付",
    east: "東",
    west: "西",
    versus: "対",
    playoff: "優勝決定戦",
    none: "取組はまだ発表されていません。発表後にもう一度リンクを送ると、ここに表示されます。",
    tabs: ["後半", "中盤", "前半"],
  },
} as const;
