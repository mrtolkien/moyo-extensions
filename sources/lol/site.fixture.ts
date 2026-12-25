// What the four hosts answer, each in its own shape and with made-up players, for the tests.

/** A value as OP.GG's server writes it: the fields of each shape first, then the value as calls. */
function said(value: unknown): string {
  const shapes = new Map<string, string>();
  const write = (v: unknown): string => {
    if (Array.isArray(v)) return `[${v.map(write).join(",")}]`;
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    const fields = Object.keys(v).join(",");
    if (!shapes.has(fields)) shapes.set(fields, `Shape${shapes.size}`);
    return `${shapes.get(fields)}(${Object.values(v).map(write).join(",")})`;
  };
  const body = write(value);
  return [...shapes].map(([fields, name]) => `class ${name}: ${fields}\n`).join("") + `\n${body}`;
}

const AT = "2026-12-23T18:40:31+09:00";
const stats = (kill: number, death: number, assist: number, result: string) => ({ kill, death, assist, minion_kill: 180, neutral_minion_kill: 20, gold_earned: 12_000, champion_level: 16, total_damage_dealt_to_champions: 20_000, result });
const player = (game_name: string, tagline: string, champion_id: number, champion_name: string, position: string, won: boolean) => ({
  summoner: { game_name, tagline },
  champion_id,
  champion_name,
  team_key: won ? "BLUE" : "RED",
  position,
  items: [3078, 0],
  stats: stats(won ? 9 : 2, won ? 1 : 5, 4, won ? "WIN" : "LOSE"),
});
const head = { id: "game0=", created_at: AT, game_type: "SOLORANKED", game_length_second: 1800 };
const team = (key: string, is_win: boolean, champion_kill: number, participants: object[]) => ({ key, game_stat: { is_win, champion_kill, gold_earned: 60_000, tower_kill: 9, dragon_kill: 3, baron_kill: 1 }, participants });

type Asked = { params: { name: string; arguments: { game_name?: string; region?: string } } };
/** The servers that a name plays on: "Twice" on two of them, "Nobody" on none. */
const SERVERS: Record<string, string[]> = { Tester: ["EUW"], Twice: ["KR", "NA"], Idle: ["EUW"] };

function opgg(asked: Asked): object {
  const { name, arguments: given } = asked.params;
  const answer = (value: object) => ({ jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text: said({ data: value }) }] } });
  if (name === "lol_get_summoner_profile") {
    if (!SERVERS[given.game_name!]?.includes(given.region!)) return { jsonrpc: "2.0", id: 1, error: { code: -32000, message: "Summoner not found" } };
    return answer({ summoner: { game_name: given.game_name, tagline: "EUW", level: given.region === "KR" ? 300 : 100, profile_image_url: null, updated_at: AT, league_stats: [{ game_type: "SOLORANKED", win: 20, lose: 10, tier_info: { tier: "GOLD", division: 2, lp: 40 } }] } });
  }
  if (name === "lol_list_summoner_matches") return answer({ game_history: given.game_name === "Idle" ? [] : [{ ...head, participants: [player("Tester", "EUW", 103, "Ahri", "MID", true)] }] });
  if (name === "lol_get_summoner_game_detail")
    return answer({
      game_detail: {
        ...head,
        average_tier_info: { tier: "GOLD", division: 2 },
        teams: [team("BLUE", true, 30, [player("Friend", "EUW", 222, "Jinx", "ADC", true), player("Tester", "EUW", 103, "Ahri", "MID", true)]), team("RED", false, 12, [player("Rival", "EUW", 238, "Zed", "MID", false)])],
      },
    });
  return { jsonrpc: "2.0", id: 1, error: { code: -32000, message: "The analysis is out of order" } };
}

const row = (label: string, value: string) => `<div class="infobox-data-row"><div class="infobox-data-label">${label}</div><div class="infobox-data-value">${value}</div></div>`;
const section = (name: string, ...values: string[]) => `<div class="infobox-header">${name}</div><div class="infobox-section-stacked">${values.map((v) => `<div class="infobox-data-row"><div class="infobox-data-value">${v}</div></div>`).join("")}</div>`;
/** An item's page on the wiki, cut to its box. */
export const ITEM = `<html><body><div class="infobox"><div class="infobox-title">Trinity Force</div>
${section("Stats", "+36 attack damage", "+15 ability haste")}
${section("Passive", `<span class="template&#95;sbc"><b>Unique – Spellblade:</b></span> Your next attack deals <b>200%&#160;base <a href="/en-us/AD">AD</a></b> bonus damage .`)}
<div class="infobox-header">Recipe</div><div class="infobox-section-stacked"><div class="infobox-data-row"><div class="infobox-data-value"><span data-item="Sheen"><img alt="" src="/en-us/images/thumb/Sheen_item.png/32px-Sheen_item.png?1"></span> + <img alt="An icon representing 133 Gold"> 133</div></div></div>
${row("Cost", "3333")}${row("Sell", "2333")}${row("ID", "3078")}</div></body></html>`;

const stat = (id: string, at1: number, grows: string) => `<span id="${id}&#95;">${at1}</span><span id="${id}&#95;&#95;lvl">${grows}</span>`;
const ability = (slot: string, name: string, text: string, levels = "", cost = "") => `<div class="skill skill&#95;${slot}" style=""><div class="ability-info-container" id="${name}">
<div class="ability-info-stats__ability">${name}</div>${cost ? `<div class="ability-info-stats__stat"><div class="ability-info-stats__stat-label">Cost:</div><div class="ability-info-stats__stat-value">${cost}</div></div>` : ""}
<div class="ability-info-content"><div class="ability-info-row"><div class="ability-info-description">${text}</div>${levels}</div></div></div></div>`;
/** A champion's page on the wiki, cut to its statistics and two abilities. */
export const CHAMPION = `<html><body><div class="infobox lvlselect type-champion-stats">${stat("Health", 590, "+104")}${stat("AttackDamage", 53, "+3")}
${row("Base AS", "0.668")}${row("AS ratio", "0.625")}${row("Bonus AS", "+2.2%")}</div>
${ability("innate", "Essence Theft", "<b>Innate:</b> Ahri heals herself.")}
${ability("q", "Orb of Deception", `Press <img alt="" src="/en-us/images/Q.png"> to send an orb.`, "<dl><dt>Damage:</dt><dd>40 / 65 (+ 50% AP)</dd></dl>", "55 mana")}</body></html>`;

/** Lolalytics' page, with its values in one list that names them by their places in base 36. */
export const TIERS = (() => {
  const objs: unknown[] = [];
  const put = (v: unknown): string => (objs.push(v) - 1).toString(36);
  const rows: [id: number, tier: number, wr: number, lane: string][] = [[103, 1, 53.6, "middle"], [222, 2, 52.1, "bottom"]];
  for (const [id, tier, wr, lane] of rows) {
    const row = put({ rank: put(1), tier: put(tier), wr: put(wr), avgWrDelta: put(1.5), pr: put(10.8), br: put(4), games: put(146_000), topElo: put(0), lane: put(lane) });
    put({ cid: put(id), row });
  }
  put({ avgWr: put(52.2) });
  put({ currentPatch: put("16.24") });
  return `<html><body><script type="qwik/json">${JSON.stringify({ objs })}</script></body></html>`;
})();

const champion = (id: string, key: string, name: string) => ({ id, key, name, title: "the Nine-Tailed Fox", tags: ["Mage"] });
const item = (name: string, total: number) => ({ name, gold: { purchasable: true, total }, maps: { "11": true } });
/** The four hosts, all answering. Riot's pictures do not come: a card is made without them. */
export const network = {
  "POST https://mcp-api.op.gg/mcp": (asked: { body?: string | null }) => ({ status: 200, body: opgg(JSON.parse(asked.body!) as Asked) }),
  "GET https://ddragon.leagueoflegends.com/api/versions.json": { status: 200, body: ["16.24.1", "16.23.1"] },
  "GET https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/champion.json": { status: 200, body: { data: { Ahri: champion("Ahri", "103", "Ahri"), Jinx: champion("Jinx", "222", "Jinx"), MonkeyKing: champion("MonkeyKing", "62", "Wukong") } } },
  "GET https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/item.json": { status: 200, body: { data: { "3078": item("Trinity Force", 3333), "3057": item("Sheen", 900) } } },
  "GET https://wiki.leagueoflegends.com/en-us/Trinity_Force": { status: 200, body: ITEM },
  "GET https://wiki.leagueoflegends.com/en-us/Ahri": { status: 200, body: CHAMPION },
  "GET https://wiki.leagueoflegends.com/en-us/Mana": { status: 200, body: "<html><body><p>Mana is a resource.</p></body></html>" },
  "GET https://lolalytics.com/lol/tierlist/*": { status: 200, body: TIERS },
  "GET https://ddragon.leagueoflegends.com/cdn/*": { status: 404, body: "" },
  "GET https://wiki.leagueoflegends.com/en-us/images/*": { status: 404, body: "" },
};

export const MATCH = "https://op.gg/lol/summoners/euw/Tester-EUW/matches/game0%3D/1798018831000";
