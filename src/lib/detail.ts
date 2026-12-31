import { parseCsv } from "./csv";
import type { Player } from "./types";

/** Match details that FPL does not publish: where shots were taken, touches in the box, duels and running.
    They come from the open FPL-Core-Insights files. A figure nobody recorded stays missing, never zero. */
export type How = "open" | "set" | "fast" | "pen";
export type Body = "right" | "left" | "head" | "other";
export interface Shot { gw: number; /** The club that took it, the player when he is known, and the other club. */ by: number; who: number | null; foe: number; home: boolean; /** Match clock, "45+2" in added time. */ at: string; /** Metres from the goal line, and from the left touchline as the attacker sees it. */ deep: number; wide: number; xg: number; end: "goal" | "save" | "post" | "block" | "miss"; how: How; with: Body }
type FromFile = "shots" | "box" | "made" | "third" | "crosses" | "beaten" | "prevented" | "claims" | "km" | "sprints";
export type RateKey = FromFile | "xg" | "xa" | "dc" | "cbi" | "tackles" | "recoveries" | "xgc" | "saves";
/** A figure per 90 minutes, and his place among the players in his position with enough minutes. */
export interface Rate { v: number; rank: number | null }
export interface Detail {
  /** First and last gameweek the details of his club's matches are in for. Null when there are none. */
  weeks: [number, number] | null; /** Gameweeks in between that are missing. */ gaps: number[];
  /** How many players in his position are ranked. */ of: number;
  rates: Partial<Record<RateKey, Rate>>; /** Shots with a known place. */ shots: Shot[]; /** What his match totals count. It can be more than the places known. */ all: { shots: number; goals: number };
  /** Won and fought. */ duels: [number, number] | null; air: [number, number] | null; /** km/h */ top: number | null;
}
/** The same for a whole club, per match. "made" is what it does, "met" is what others do against it. */
export type ClubKey = "xg" | "shots" | "big" | "box" | "set" | "ball";
export interface Side { shots: Shot[]; rates: Partial<Record<ClubKey, Rate>> }
export interface ClubDetail { weeks: [number, number]; gaps: number[]; /** Matches with details. FPL can be a match ahead. */ games: number; of: number; made: Side; met: Side }
interface ClubSums { games: number; /** Gameweeks its details are in for, and those with only a final score. */ weeks: number[]; bare: number[]; made: Partial<Record<ClubKey, number>>; met: Partial<Record<ClubKey, number>> }
export interface WeekFiles { gw: number; matches: string; players: string; shots: string }
interface Sums { n: Partial<Record<FromFile, number>>; min: Partial<Record<FromFile, number>>; duels: [number, number]; air: [number, number]; top: number; shots: number; goals: number }
export interface Files { weeks: number[]; sums: Map<number, Sums>; clubs: Map<number, ClubSums>; /** Every shot in the order they were taken. */ shots: Shot[] }

/** Five full matches. Below that a figure per 90 minutes says more about luck than about the player. */
export const RANKED = 450;
const LONG = 105, WIDE = 68;
/** An empty cell means none for most columns. For these it means that nobody measured it. */
const MEASURED = new Set<FromFile>(["prevented", "claims", "km", "sprints"]);
const COLUMN: Record<FromFile, string> = { shots: "total_shots", box: "touches_opposition_box", made: "chances_created", third: "final_third_passes", crosses: "accurate_crosses", beaten: "dribbled_past", prevented: "goals_prevented", claims: "high_claim", km: "distance_covered", sprints: "number_of_sprints" };
const KEYS = Object.keys(COLUMN) as FromFile[];
const CLUB: Record<ClubKey, string> = { xg: "expected_goals_xg", shots: "total_shots", big: "big_chances", box: "touches_in_opposition_box", set: "xg_set_play", ball: "possession" };
const CLUB_KEYS = Object.keys(CLUB) as ClubKey[];
const per90 = (total: number | undefined, p: Player) => (total == null || !p.minutes ? null : (total / p.minutes) * 90);
const FPL: Record<Exclude<RateKey, FromFile>, (p: Player) => number | null> = { xg: (p) => p.x.expected_goals_per_90 ?? null, xa: (p) => p.x.expected_assists_per_90 ?? null, dc: (p) => p.x.defensive_contribution_per_90 ?? null, cbi: (p) => per90(p.x.clearances_blocks_interceptions, p), tackles: (p) => per90(p.x.tackles, p), recoveries: (p) => per90(p.x.recoveries, p), xgc: (p) => p.x.expected_goals_conceded_per_90 ?? null, saves: (p) => p.x.saves_per_90 ?? null };
/** For these the smallest number is the best one. */
const LOW = new Set<RateKey>(["beaten", "xgc"]);
const HOW: Record<string, How> = { corner: "set", "set-piece": "set", "throw-in-set-piece": "set", "free-kick": "set", "fast-break": "fast", penalty: "pen" };
const END: Record<string, Shot["end"]> = { goal: "goal", save: "save", post: "post", block: "block", "blocked-off-line": "block" };
const BODY: Record<string, Body> = { "right-foot": "right", "left-foot": "left", head: "head" };
const num = (x: string | undefined): number | null => { if (x == null || x.trim() === "") return null; const n = Number(x); return Number.isFinite(n) ? n : null; };
const round = (x: number, dp = 2) => Math.round(x * 10 ** dp) / 10 ** dp;

/** What a player still misses in one match: shots, expected goals and goals that his totals count and the shot list does not. */
export interface Owed { id: number; n: number; xg: number; goals: number }
/** Some shots in the files carry no player. They are given to one only when the match totals leave a single answer. Returns a player or null for each shot. */
export function claim(loose: { xg: number; goal: boolean }[], owed: Owed[]): (number | null)[] {
  const none = loose.map(() => null), all = owed.reduce((a, o) => a + o.n, 0); if (!owed.length || all !== loose.length) return none;
  if (owed.length === 1) return loose.map(() => owed[0].id);
  if (loose.length > 14) return none;
  const found: { off: number; who: number[] }[] = [], who: number[] = Array(loose.length).fill(-1); let steps = 0;
  const give = (o: number, from: number, left: number, xg: number, goals: number, off: number) => {
    if (++steps > 60_000) return;
    if (left === 0) { if (goals !== owed[o].goals) return; const worst = Math.max(off, Math.abs(xg - owed[o].xg)); if (worst > 0.1) return; if (o === owed.length - 1) found.push({ off: worst, who: [...who] }); else give(o + 1, 0, owed[o + 1].n, 0, 0, worst); return; }
    for (let i = from; i < loose.length; i++) { if (who[i] >= 0) continue; who[i] = o; give(o, i + 1, left - 1, xg + loose[i].xg, goals + Number(loose[i].goal), off); who[i] = -1; }
  };
  give(0, 0, owed[0].n, 0, 0, 0); if (steps > 60_000 || !found.length) return none;
  found.sort((a, b) => a.off - b.off); const best = found[0]; if (best.off > 0.06) return none;
  // Every answer that fits nearly as well has to agree on a shot before it counts.
  const close = found.filter((f) => f.off <= best.off + (best.off < 0.012 ? Math.max(0.02 - best.off, best.off * 2) : 0.04));
  return loose.map((_, i) => (close.every((f) => f.who[i] === best.who[i]) ? owed[best.who[i]].id : null));
}

/** Adds the week files up per player. `clubs` turns a club's lasting code into its number this season. */
export function readFiles(weeks: WeekFiles[], players: Pick<Player, "id" | "team">[], clubs: Map<number, number>): Files {
  const team = new Map(players.map((p) => [p.id, p.team])), sums: Files["sums"] = new Map(), total: Files["clubs"] = new Map(), shots: Shot[] = [];
  for (const w of weeks) {
    const games = new Map<string, { home: number; away: number }>(), owed = new Map<string, Owed>(), loose = new Map<string, Record<string, string>[]>(), people = parseCsv(w.players), taken = parseCsv(w.shots), known = new Set([...people, ...taken].map((r) => r.match_id));
    for (const m of parseCsv(w.matches)) {
      if (m.finished !== "True" || games.has(m.match_id)) continue; const home = clubs.get(Number(m.home_team)) ?? 0, away = clubs.get(Number(m.away_team)) ?? 0;
      // The final score is listed hours before the details. Counting such a match would pull every figure per match down.
      const full = known.has(m.match_id) || CLUB_KEYS.some((k) => num(m[`home_${CLUB[k]}`]) != null); if (full) games.set(m.match_id, { home, away });
      for (const [id, own, other] of [[home, "home", "away"], [away, "away", "home"]] as const) { const c: ClubSums = total.get(id) ?? { games: 0, weeks: [], bare: [], made: {}, met: {} }; total.set(id, c); if (!full) { c.bare.push(w.gw); continue; } c.games++; c.weeks.push(w.gw); for (const k of CLUB_KEYS) for (const [side, x] of [["made", own], ["met", other]] as const) { const v = num(m[`${x}_${CLUB[k]}`]); if (v != null) c[side][k] = (c[side][k] ?? 0) + v; } }
    }
    for (const r of people) {
      const id = Number(r.player_id), min = num(r.minutes_played) ?? 0, key = `${r.match_id}|${id}`; if (!games.has(r.match_id) || !team.has(id) || min <= 0 || owed.has(key)) continue;
      const s: Sums = sums.get(id) ?? { n: {}, min: {}, duels: [0, 0], air: [0, 0], top: 0, shots: 0, goals: 0 }; sums.set(id, s);
      for (const k of KEYS) { const v = num(r[COLUMN[k]]); if (r[COLUMN[k]] === undefined || (v == null && MEASURED.has(k))) continue; s.n[k] = (s.n[k] ?? 0) + (v ?? 0); s.min[k] = (s.min[k] ?? 0) + min; }
      const won = num(r.duels_won) ?? 0, high = num(r.aerial_duels_won) ?? 0, share = num(r.aerial_duels_won_percent) ?? 0; s.duels[0] += won; s.duels[1] += won + (num(r.duels_lost) ?? 0); if (high && share) { s.air[0] += high; s.air[1] += Math.round((high / share) * 100); }
      s.top = Math.max(s.top, num(r.top_speed) ?? 0); const n = num(r.total_shots) ?? 0, goals = num(r.goals) ?? 0; s.shots += n; s.goals += goals; owed.set(key, { id, n, xg: num(r.xg) ?? 0, goals });
    }
    const put = (id: number | null, r: Record<string, string>) => { const g = games.get(r.match_id)!, home = r.is_home === "True", deep = num(r.start_x), wide = num(r.start_y), plus = num(r.added_time); if (deep == null || wide == null) return; shots.push({ gw: w.gw, by: home ? g.home : g.away, who: id != null && team.has(id) ? id : null, foe: home ? g.away : g.home, home, at: `${num(r.minute) ?? 0}${plus ? `+${plus}` : ""}`, deep: round((deep * LONG) / 100, 1), wide: round((wide * WIDE) / 100, 1), xg: round(num(r.xg) ?? 0), end: END[r.outcome] ?? "miss", how: HOW[r.situation] ?? "open", with: BODY[r.body_part] ?? "other" }); };
    for (const r of taken) {
      const g = games.get(r.match_id), id = num(r.player_id); if (!g) continue;
      const side = r.is_home === "True" ? g.home : g.away, goal = r.outcome === "goal"; if (id == null) { const k = `${r.match_id}|${side}`; loose.set(k, [...(loose.get(k) ?? []), r]); continue; }
      // An own goal is listed as a shot of the side it counted for. It is not a shot of his.
      const o = owed.get(`${r.match_id}|${id}`), club = team.get(id); if ((club !== side && (club === g.home || club === g.away)) || (goal && o && o.goals <= 0)) continue;
      put(id, r); if (o) { o.n--; o.xg -= num(r.xg) ?? 0; o.goals -= Number(goal); }
    }
    for (const [k, rows] of loose) { const [match, club] = k.split("|"), left = [...owed].flatMap(([x, o]) => (o.n > 0 && x === `${match}|${o.id}` && team.get(o.id) === Number(club) ? [o] : [])); claim(rows.map((r) => ({ xg: num(r.xg) ?? 0, goal: r.outcome === "goal" })), left).forEach((id, i) => put(id, rows[i])); }
  }
  return { weeks: weeks.map((w) => w.gw).sort((a, b) => a - b), sums, clubs: total, shots: shots.sort((a, b) => a.gw - b.gw || parseInt(a.at) - parseInt(b.at)) };
}

/** From the first to the last gameweek with details of a club's match, and what is missing in between. A gameweek it did not play in is not missing. */
function span(f: Files | null, club: number): Pick<Detail, "weeks" | "gaps"> {
  const c = f?.clubs.get(club); if (!c?.weeks.length) return { weeks: null, gaps: [] }; const a = Math.min(...c.weeks), b = Math.max(...c.weeks);
  return { weeks: [a, b], gaps: Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((g) => !c.weeks.includes(g) && (!f!.weeks.includes(g) || c.bare.includes(g))) };
}
/** Everything one player's file shows beyond his gameweeks. Works without the match files, with FPL's own figures only. */
export function detailOf(p: Player, players: Player[], f: Files | null): Detail {
  const field = players.filter((q) => q.pos === p.pos && (q.minutes ?? 0) >= RANKED), s = f?.sums.get(p.id), mine = f?.shots.filter((x) => x.who === p.id) ?? [], rates: Detail["rates"] = {};
  const fromFile = (k: FromFile) => (q: Player) => { const t = f?.sums.get(q.id), min = t?.min[k] ?? 0; return min >= 90 ? ((t!.n[k] ?? 0) / (k === "km" ? 1000 : 1) / min) * 90 : null; };
  const add = (k: RateKey, get: (q: Player) => number | null) => { const v = get(p); if (v == null) return; const others = field.flatMap((q) => { const x = get(q); return x == null ? [] : [x]; }); rates[k] = { v: round(v), rank: (p.minutes ?? 0) >= RANKED && (round(v) !== 0 || LOW.has(k)) ? 1 + others.filter((x) => (LOW.has(k) ? round(x) < round(v) : round(x) > round(v))).length : null }; };
  if (p.minutes) for (const [k, get] of Object.entries(FPL)) add(k as RateKey, get); for (const k of KEYS) add(k, fromFile(k));
  return { ...span(f, p.team), of: field.length, rates, shots: mine, all: { shots: Math.max(s?.shots ?? 0, mine.length), goals: s?.goals ?? 0 }, duels: s && s.duels[1] >= 10 ? s.duels : null, air: s && s.air[1] >= 10 ? s.air : null, top: s?.top ? round(s.top, 1) : null };
}

/** A club's file: every shot it took and faced, and its figures per match among all clubs. */
export function clubOf(id: number, f: Files): ClubDetail | null {
  const { weeks, gaps } = span(f, id); if (!weeks) return null; const field = [...f.clubs].filter(([, c]) => c.games > 0).map(([c]) => c), per = (c: number, side: "made" | "met", k: ClubKey) => { const x = f.clubs.get(c)!; return x[side][k] == null ? null : round(x[side][k]! / x.games); };
  const rates = (side: "made" | "met"): Side["rates"] => Object.fromEntries(CLUB_KEYS.flatMap((k) => { const v = per(id, side, k); if (v == null) return []; const all = field.flatMap((c) => per(c, side, k) ?? []); return [[k, { v, rank: 1 + all.filter((x) => (side === "met" ? x < v : x > v)).length }]]; }));
  return { weeks, gaps, games: f.clubs.get(id)!.games, of: field.length, made: { shots: f.shots.filter((x) => x.by === id), rates: rates("made") }, met: { shots: f.shots.filter((x) => x.foe === id), rates: rates("met") } };
}
