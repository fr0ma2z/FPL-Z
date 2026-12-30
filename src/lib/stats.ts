import type { Player, Snapshot } from "./types";
/** Every player figure FPL publishes plus the FPL Z forecast, in one list. Tables, player pages and the CSV all read it. */
export type Group = "Expected points" | "Points and value" | "Playing time" | "Attack" | "Defence" | "Bonus and ICT" | "Set pieces" | "Transfers and price";
export interface Stat { key: string; label: string; group: Group; dp: number; help?: string; unit?: "£" | "%"; get: (p: Player, s: Snapshot) => number | null }
const f = (group: Group, key: string, label: string, dp = 0, help?: string, unit?: Stat["unit"]): Stat => ({ key, label, group, dp, help, unit, get: (p) => p.x[key] ?? null });
const own = (group: Group, key: keyof Player, label: string, dp = 0, help?: string, unit?: Stat["unit"]): Stat => ({ key, label, group, dp, help, unit, get: (p) => p[key] as number | null });
export const xpOver = (s: Snapshot, id: number, n: number): number | null => { const q = s.forecast.players[id]; return q ? s.forecast.gws.slice(0, n).reduce((a, g) => a + q.gws[g].xp, 0) : null; };
const next = (n: number): Stat => ({ key: `xp${n}`, label: n === 1 ? "xPts next" : `xPts next ${n}`, group: "Expected points", dp: 1, help: `FPL Z expected points over the next ${n === 1 ? "gameweek" : `${n} gameweeks`}`, get: (p, s) => xpOver(s, p.id, n) });
const E: Group = "Expected points", P: Group = "Points and value", T: Group = "Playing time", A: Group = "Attack", D: Group = "Defence", B: Group = "Bonus and ICT", S: Group = "Set pieces", M: Group = "Transfers and price";
export const STATS: Stat[] = [
  next(1), next(3), next(5), own(E, "epNext", "FPL xPts next", 1, "FPL's own estimate for the next gameweek"), f(E, "ep_this", "FPL xPts this", 1, "FPL's own estimate for the current gameweek"),
  { key: "ps", label: "Start chance", group: E, dp: 0, unit: "%", help: "FPL Z chance of starting the next match", get: (p, s) => { const q = s.forecast.players[p.id]?.gws[s.forecast.gws[0]]; return q ? q.pStart * 100 : null; } },
  own(P, "points", "Total points"), { key: "event_points", label: "Points this GW", group: P, dp: 0, help: "Empty until his club kicks off", get: (p, s) => (s.fixtures.some((x) => x.gw === s.currentGw && x.started && (x.home === p.team || x.away === p.team)) ? (p.x.event_points ?? null) : null) }, f(P, "points_per_game", "Points per match", 1), own(P, "form", "Form", 1, "Average points a match over 30 days"), f(P, "value_season", "Points per £m", 1, "Season points for each £1m of price"), f(P, "value_form", "Form per £m", 1), f(P, "dreamteam_count", "Dream team"),
  own(T, "minutes", "Minutes"), own(T, "starts", "Starts"), f(T, "starts_per_90", "Starts per 90", 2),
  own(A, "goals", "Goals"), own(A, "xg", "xG", 2, "Expected goals"), f(A, "expected_goals_per_90", "xG per 90", 2), own(A, "assists", "Assists"), own(A, "xa", "xA", 2, "Expected assists"), f(A, "expected_assists_per_90", "xA per 90", 2), own(A, "xgi", "xGI", 2, "Expected goal involvements, xG plus xA"), f(A, "expected_goal_involvements_per_90", "xGI per 90", 2),
  { key: "luck", label: "G+A minus xGI", group: A, dp: 1, help: "Above zero means more goals and assists than the chances suggest", get: (p) => (p.goals == null || p.assists == null || p.xgi == null ? null : p.goals + p.assists - p.xgi) }, f(A, "penalties_missed", "Pens missed"),
  own(D, "cs", "Clean sheets"), f(D, "clean_sheets_per_90", "Clean sheets per 90", 2), f(D, "goals_conceded", "Goals against", 0, "Goals conceded while on the pitch"), f(D, "goals_conceded_per_90", "Goals against per 90", 2), own(D, "xgc", "xGA", 2, "Expected goals against while on the pitch. FPL calls it xGC"), f(D, "expected_goals_conceded_per_90", "xGA per 90", 2),
  own(D, "dc", "Def. contributions", 0, "Clearances, blocks, interceptions and tackles, plus recoveries for midfielders and forwards"), f(D, "defensive_contribution_per_90", "Def. contr. per 90", 2), f(D, "clearances_blocks_interceptions", "Clear., blocks, interc."), f(D, "tackles", "Tackles"), f(D, "recoveries", "Recoveries"), own(D, "saves", "Saves"), f(D, "saves_per_90", "Saves per 90", 2), f(D, "penalties_saved", "Pens saved"), f(D, "own_goals", "Own goals"), f(D, "yellow_cards", "Yellow cards"), f(D, "red_cards", "Red cards"),
  own(B, "bonus", "Bonus"), f(B, "bps", "BPS", 0, "Bonus points system score"), f(B, "influence", "Influence", 1), f(B, "creativity", "Creativity", 1), f(B, "threat", "Threat", 1), f(B, "ict_index", "ICT index", 1),
  own(S, "pens", "Penalty order", 0, "1 is first choice"), own(S, "corners", "Corner order"), own(S, "freeKicks", "Free kick order"),
  own(M, "cost", "Price", 1, undefined, "£"), own(M, "owned", "Owned", 1, undefined, "%"), own(M, "inEvent", "In this GW"), own(M, "outEvent", "Out this GW"), { key: "net", label: "Net this GW", group: M, dp: 0, help: "Transfers in minus transfers out", get: (p) => (p.inEvent == null || p.outEvent == null ? null : p.inEvent - p.outEvent) }, own(M, "inTotal", "In this season"), own(M, "outTotal", "Out this season"), own(M, "costEvent", "Price move this GW", 1, undefined, "£"), own(M, "costStart", "Price move this season", 1, undefined, "£"), own(M, "priceLikelihood", "FPL price indicator", 1, "FPL's own progress towards a price change, not a guarantee", "%"),
];
export const STAT = new Map(STATS.map((x) => [x.key, x]));
export const GROUPS = [...new Set(STATS.map((x) => x.group))];
/** Feed fields that only the statistics list uses. */
export const EXTRA_KEYS = "ep_this event_points points_per_game value_season value_form dreamteam_count starts_per_90 expected_goals_per_90 expected_assists_per_90 expected_goal_involvements_per_90 penalties_missed clean_sheets_per_90 goals_conceded goals_conceded_per_90 expected_goals_conceded_per_90 defensive_contribution_per_90 clearances_blocks_interceptions tackles recoveries saves_per_90 penalties_saved own_goals yellow_cards red_cards bps influence creativity threat ict_index".split(" ");
export function show(x: Stat, v: number | null): string {
  if (v == null) return "–"; const n = x.unit === "£" ? v / 10 : v, t = Math.abs(n).toLocaleString("en-GB", { minimumFractionDigits: x.dp, maximumFractionDigits: x.dp }), neg = n < 0 && Number(t.replace(/,/g, "")) !== 0 ? "−" : "";
  return `${neg}${x.unit === "£" ? "£" : ""}${t}${x.unit === "£" ? "m" : x.unit === "%" ? "%" : ""}`;
}
export function toCsv(ps: Player[], s: Snapshot): string {
  // A leading apostrophe stops spreadsheets running a name as a formula.
  const q = (v: string) => { const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; }, club = new Map(s.clubs.map((c) => [c.id, c.name])), pos = { 1: "GK", 2: "DEF", 3: "MID", 4: "FWD" };
  const num = (x: Stat, p: Player) => { const v = x.get(p, s); return v == null ? "" : String(Math.round((x.unit === "£" ? v / 10 : v) * 1000) / 1000); };
  return "\uFEFF" + [["ID", "Player", "Club", "Position", "Status", "News", ...STATS.map((x) => x.label)].map(q).join(","), ...ps.map((p) => [String(p.id), q(p.name), q(club.get(p.team) ?? ""), pos[p.pos], p.status, q(p.news), ...STATS.map((x) => num(x, p))].join(","))].join("\r\n");
}
