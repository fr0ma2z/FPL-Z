import type { z } from "zod";
import type { Bootstrap, Fixtures, History, Live } from "./fpl-schema";
import { clubStats } from "./clubstats";
import { learn, memory } from "./learn";
import { forecast, params, type Params } from "./model";
import { EXTRA_KEYS } from "./stats";
import { DEFAULT_RULES, DEFAULT_SCORING, nextFree } from "./rules";
import type { ChipName, ChipWindow, Fixture, HistRow, Learned, Player, Pos, Rules, Scoring, Snapshot, SourceState } from "./types";

type B = z.infer<typeof Bootstrap>;
const POS: Pos[] = [1, 2, 3, 4], KEY: Record<Pos, string> = { 1: "GKP", 2: "DEF", 3: "MID", 4: "FWD" };

/** Uses the feed's scoring where it is present and well formed, otherwise the checked defaults. */
export function readRules(b: B): Rules {
  const raw = b.game_config?.scoring, d = DEFAULT_SCORING;
  const one = (k: string, f: number) => (typeof raw?.[k] === "number" ? (raw[k] as number) : f);
  const per = (k: string, f: Record<Pos, number>) => { const v = raw?.[k]; if (!v || typeof v !== "object") return f; const o = v as Record<string, unknown>; return Object.fromEntries(POS.map((p) => [p, typeof o[KEY[p]] === "number" ? o[KEY[p]] : f[p]])) as Record<Pos, number>; };
  const scoring: Scoring = { ...d, short: one("short_play", d.short), long: one("long_play", d.long), goal: per("goals_scored", d.goal), assist: one("assists", d.assist), cs: per("clean_sheets", d.cs), concede: per("goals_conceded", d.concede), yellow: one("yellow_cards", d.yellow) };
  const squad = { ...DEFAULT_RULES.squad };
  for (const t of b.element_types) if (POS.includes(t.id as Pos)) squad[t.id as Pos] = { select: t.squad_select, min: t.squad_min_play, max: t.squad_max_play };
  const extra = b.game_settings.max_extra_free_transfers;
  return { ...DEFAULT_RULES, squad, clubLimit: b.game_settings.squad_team_limit ?? DEFAULT_RULES.clubLimit, transferCap: b.game_settings.transfers_cap ?? DEFAULT_RULES.transferCap, maxFree: extra ? extra + 1 : DEFAULT_RULES.maxFree, scoring, source: raw ? "feed" : "default" };
}
/** A match counts as finished at the final whistle. FPL confirms bonus points a few hours later. */
export const toFixtures = (f: z.infer<typeof Fixtures>): Fixture[] => f.map((x) => ({ id: x.id, gw: x.event, home: x.team_h, away: x.team_a, hs: x.team_h_score, as: x.team_a_score, kickoff: x.kickoff_time, provisional: x.provisional_start_time, started: !!x.started, finished: x.finished || x.finished_provisional, fdrHome: x.team_h_difficulty, fdrAway: x.team_a_difficulty }));
export const toPlayers = (b: B): Player[] => b.elements.filter((e) => POS.includes(e.element_type as Pos)).map((e) => ({
  id: e.id, code: e.code, name: e.web_name, full: `${e.first_name} ${e.second_name}`.trim() || e.web_name, born: e.birth_date || null, joined: e.team_join_date || null, team: e.team, pos: e.element_type as Pos, cost: e.now_cost, status: e.status, chance: e.chance_of_playing_next_round, news: e.news, newsAdded: e.news_added, newsLink: /^https:\/\//.test(e.scout_news_link) ? e.scout_news_link : null,
  eligible: e.can_select !== false && e.can_transact !== false && !e.removed, epNext: e.ep_next, owned: e.selected_by_percent, inEvent: e.transfers_in_event, outEvent: e.transfers_out_event, inTotal: e.transfers_in, outTotal: e.transfers_out,
  costEvent: e.cost_change_event, costStart: e.cost_change_start, priceLikelihood: e.price_change_percent, starts: e.starts, minutes: e.minutes, points: e.total_points, form: e.form, goals: e.goals_scored, assists: e.assists, xg: e.expected_goals, xa: e.expected_assists, xgi: e.expected_goal_involvements, xgc: e.expected_goals_conceded,
  cs: e.clean_sheets, saves: e.saves, bonus: e.bonus, dc: e.defensive_contribution, pens: e.penalties_order, corners: e.corners_and_indirect_freekicks_order, freeKicks: e.direct_freekicks_order,
  x: Object.fromEntries(EXTRA_KEYS.flatMap((k) => { const v = (e as Record<string, unknown>)[k], n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN; return Number.isFinite(n) ? [[k, n]] : []; })),
}));

export type HistoryMap = Map<number, HistRow[]>;
/** The gameweek being played, once at least one of its matches is over. */
export function underway(events: Snapshot["events"], fixtures: Fixture[]): Learned["now"] {
  const e = events.find((x) => x.isCurrent && !x.finished), f = fixtures.filter((x) => x.gw === e?.id), done = f.filter((x) => x.finished).length;
  return e && done ? { gw: e.id, done, of: f.length } : null;
}
export function toHistory(weeks: { gw: number; live: z.infer<typeof Live> }[], players: Player[], fixtures: Fixture[]): HistoryMap {
  const out: HistoryMap = new Map(), team = new Map(players.map((p) => [p.id, p.team])), byId = new Map(fixtures.map((f) => [f.id, f]));
  for (const { gw, live } of [...weeks].sort((a, b) => a.gw - b.gw)) { const open = fixtures.some((f) => f.gw === gw && !f.finished); for (const e of live.elements) {
    const t = team.get(e.id); if (t == null) continue;
    const ids = [...new Set(e.explain.map((x) => x.fixture))], s = e.stats;
    // While a gameweek is being played, only players whose matches are all over have a result.
    if (open && (!ids.length || ids.some((i) => byId.get(i)?.finished === false) || fixtures.some((f) => f.gw === gw && !f.finished && (f.home === t || f.away === t)))) continue;
    // A gameweek at a previous club says little about minutes at this one, so only this club's matches count as chances to start.
    const here = ids.filter((i) => { const f = byId.get(i); return f && (f.home === t || f.away === t); });
    if (ids.length && !here.length && s.minutes === 0) continue;
    const row: HistRow = { gw, fixtures: ids, min: s.minutes, starts: s.starts ?? (s.minutes >= 60 ? 1 : 0), g: s.goals_scored, a: s.assists, xg: s.expected_goals ?? 0, xa: s.expected_assists ?? 0, xgc: s.expected_goals_conceded ?? 0, cs: s.clean_sheets, gc: s.goals_conceded, dc: s.defensive_contribution ?? 0, saves: s.saves, bonus: s.bonus, yc: s.yellow_cards, pts: s.total_points };
    const l = out.get(e.id); if (l) l.push(row); else out.set(e.id, [row]);
  } }
  return out;
}
const CHIPS: ChipName[] = ["wildcard", "freehit", "bboost", "3xc"];
export function toChips(b: B): ChipWindow[] { return b.chips.filter((c) => CHIPS.includes(c.name as ChipName)).map((c) => ({ id: c.id, name: c.name as ChipName, start: c.start_event, stop: c.stop_event })); }

export function buildSnapshot(a: { mode: "live" | "demo"; season: string; now: number; sources: SourceState[]; events: Snapshot["events"]; rules: Rules; chips: ChipWindow[]; clubs: Snapshot["clubs"]; players: Player[]; fixtures: Fixture[]; history: HistoryMap; horizon?: number; settings?: Params }): Snapshot {
  const next = a.events.find((e) => e.isNext) ?? null, passed = !!next?.deadline && a.now >= Date.parse(next.deadline);
  const gws = next ? a.events.filter((e) => e.id >= next.id).slice(0, a.horizon ?? 5).map((e) => e.id) : [];
  const P = a.settings ?? (a.mode === "live" && next ? learn(params, memory, a.players, a.history, a.fixtures, next.id) : params);
  const f = gws.length ? forecast({ players: a.players, history: a.history, fixtures: a.fixtures, gws, deadlines: Object.fromEntries(a.events.map((e) => [e.id, e.deadline])), rules: a.rules }, P) : { version: "none", gws: [], players: {}, matches: {}, trainedOnGws: 0 };
  // Four decimals are plenty for display and halve the download.
  const slim = JSON.parse(JSON.stringify(f, (_, v) => (typeof v === "number" ? Math.round(v * 1e4) / 1e4 : v)));
  return { mode: a.mode, season: a.season, asOf: new Date(a.now).toISOString(), sources: a.sources, events: a.events, currentGw: a.events.find((e) => e.isCurrent)?.id ?? null, nextGw: next?.id ?? null, deadline: next?.deadline ?? null, windowAmbiguous: passed, rules: a.rules, chips: a.chips, clubs: a.clubs, players: a.players, fixtures: a.fixtures, clubStats: clubStats(a.clubs, a.players, a.fixtures, a.history), forecast: slim,
    learned: { matches: a.fixtures.filter((f) => f.finished).length, gws: a.events.filter((e) => e.finished).length, now: underway(a.events, a.fixtures), games: [...a.history.values()].reduce((n, r) => n + r.filter((x) => x.min > 0).length, 0), seasons: a.mode === "live" ? memory.seasons : [], before: a.mode === "live" ? memory.games : 0 } };
}

/** Free transfers for the next gameweek, rebuilt from public history. An estimate the manager must confirm. */
export function estimateFree(h: z.infer<typeof History>, maxFree: number): number {
  const chip = new Map(h.chips.map((c) => [c.event, c.name])); let free = 1;
  h.current.sort((a, b) => a.event - b.event).slice(1).forEach((e) => { const c = chip.get(e.event); if (c !== "wildcard" && c !== "freehit") free = nextFree(free, e.event_transfers, maxFree); });
  return free;
}
export function chipsLeft(windows: ChipWindow[], used: { name: string; event: number }[], gw: number): ChipName[] {
  return windows.filter((w) => w.stop >= gw && w.start <= gw && !used.some((u) => u.name === w.name && u.event >= w.start && u.event <= w.stop)).map((w) => w.name);
}
/** Points at stake with two fixtures, none, or a match without a date are different states and are shown as such. */
export type WeekState = "blank" | "single" | "double" | "undated";
export function weekState(fixtures: Fixture[], team: number, gw: number): WeekState {
  const f = fixtures.filter((x) => x.gw === gw && (x.home === team || x.away === team));
  return f.length === 0 ? "blank" : f.length > 1 ? "double" : f[0].kickoff ? "single" : "undated";
}
/** The next gameweek in which some club plays twice, as the fixtures stand today. */
export const nextDouble = (s: Pick<Snapshot, "clubs" | "events" | "fixtures" | "nextGw">): number | null => s.events.find((e) => s.nextGw != null && e.id >= s.nextGw && s.clubs.some((c) => weekState(s.fixtures, c.id, e.id) === "double"))?.id ?? null;
export const unscheduled = (fixtures: Fixture[], team: number) => fixtures.filter((x) => x.gw == null && !x.finished && (x.home === team || x.away === team));
