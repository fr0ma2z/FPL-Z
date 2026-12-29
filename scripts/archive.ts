/** Loads the public vaastav/Fantasy-Premier-League archive (MIT) into the app's own shapes. Data stays in .data/, never in git. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv } from "../src/lib/csv";
import { DEFAULT_RULES } from "../src/lib/rules";
import type { ModelInput, ModelPlayer } from "../src/lib/model";
import type { Fixture, HistRow, Pos, Rules } from "../src/lib/types";

const BASE = "https://raw.githubusercontent.com/vaastav/Fantasy-Premier-League/master/data";
const FILES = ["gws/merged_gw.csv", "fixtures.csv", "players_raw.csv", "teams.csv"];
export const DATA = process.env.FPLZ_ARCHIVE_DIR ?? join(process.cwd(), ".data");

export async function load(season: string, file: string): Promise<Record<string, string>[]> {
  const path = join(DATA, season, file.replace("/", "_"));
  if (!existsSync(path)) {
    const res = await fetch(`${BASE}/${season}/${file}`, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`Archive ${season}/${file}: HTTP ${res.status}`);
    mkdirSync(join(DATA, season), { recursive: true }); writeFileSync(path, await res.text());
  }
  return parseCsv(readFileSync(path, "utf8"));
}
const POS: Record<string, Pos> = { GK: 1, GKP: 1, DEF: 2, MID: 3, FWD: 4 };
export const n = (x: string | undefined) => (x == null || x === "" || x === "None" ? 0 : Number(x));
export const orNull = (x: string | undefined) => (x == null || x === "" || x === "None" ? null : Number(x));

export interface GwPlayer extends ModelPlayer { name: string; transfersIn: number; pts: number; min: number; starts: number }
export interface Season { name: string; rules: Rules; fixtures: Fixture[]; history: Map<number, HistRow[]>; at: Map<number, Map<number, GwPlayer>>; gws: number[] }

export async function season(name: string): Promise<Season> {
  const [rows, fx] = await Promise.all(FILES.slice(0, 2).map((f) => load(name, f)));
  const fixtures: Fixture[] = fx.map((f) => ({ id: n(f.id), gw: orNull(f.event), home: n(f.team_h), away: n(f.team_a), hs: orNull(f.team_h_score), as: orNull(f.team_a_score), kickoff: f.kickoff_time || null, provisional: f.provisional_start_time === "True", started: f.started === "True", finished: f.finished === "True", fdrHome: orNull(f.team_h_difficulty), fdrAway: orNull(f.team_a_difficulty) }));
  const byId = new Map(fixtures.map((f) => [f.id, f]));
  const history = new Map<number, HistRow[]>(); const at = new Map<number, Map<number, GwPlayer>>();
  for (const r of rows) {
    const pos = POS[r.position]; if (!pos) continue; // 2024-25 assistant managers
    const id = n(r.element), gw = n(r.round), f = byId.get(n(r.fixture)); if (!f) continue;
    const list = history.get(id) ?? []; history.set(id, list);
    let h = list.find((x) => x.gw === gw);
    if (!h) { h = { gw, fixtures: [], min: 0, starts: 0, g: 0, a: 0, xg: 0, xa: 0, xgc: 0, cs: 0, gc: 0, dc: 0, saves: 0, bonus: 0, yc: 0, pts: 0 }; list.push(h); }
    h.fixtures.push(f.id); h.min += n(r.minutes); h.starts += n(r.starts); h.g += n(r.goals_scored); h.a += n(r.assists); h.xg += n(r.expected_goals); h.xa += n(r.expected_assists);
    h.xgc += n(r.expected_goals_conceded); h.cs += n(r.clean_sheets); h.gc += n(r.goals_conceded); h.dc += n(r.defensive_contribution); h.saves += n(r.saves); h.bonus += n(r.bonus); h.yc += n(r.yellow_cards); h.pts += n(r.total_points);
    const g = at.get(gw) ?? new Map<number, GwPlayer>(); at.set(gw, g);
    g.set(id, { id, name: r.name, team: r.was_home === "True" ? f.home : f.away, pos, cost: n(r.value), status: "a", chance: null, news: "", transfersIn: n(r.transfers_in), pts: h.pts, min: h.min, starts: h.starts });
  }
  const gws = [...at.keys()].sort((a, b) => a - b);
  const rules: Rules = name < "2025" ? { ...DEFAULT_RULES, scoring: { ...DEFAULT_RULES.scoring, dc: { 1: 0, 2: 0, 3: 0, 4: 0 } } } : DEFAULT_RULES;
  return { name, rules, fixtures, history, at, gws };
}
export function inputAt(s: Season, gw: number, horizon = 1): ModelInput {
  const gws = Array.from({ length: horizon }, (_, i) => gw + i).filter((g) => s.at.has(g));
  // Results at or after the target deadline are blanked so a bug cannot leak them into a forecast.
  const fixtures = s.fixtures.map((f) => (f.gw != null && f.gw < gw ? f : { ...f, hs: null, as: null, finished: false }));
  return { players: [...s.at.get(gw)!.values()], history: new Map([...s.history].map(([k, v]) => [k, v.filter((r) => r.gw < gw)])), fixtures, gws, deadlines: {}, rules: s.rules };
}
