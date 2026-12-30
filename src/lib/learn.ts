/**
 * What the model learns by itself. Two full seasons are stored as running totals; after every match this season's are added
 * and each fitted constant is worked out again. Pure: no network, clock or randomness, so the app and the tests share it.
 */
import { sigmoid, startFeatures, type Params } from "./model";
import type { Fixture, HistRow, Pos } from "./types";
import MEMORY from "./model-memory.json" with { type: "json" };

export const RATES = ["xg", "xa", "saves", "dc", "bonus", "yc"] as const;
export type RateKey = (typeof RATES)[number];
/** Sums behind one weighted straight line: weight, x, y, x squared, x times y. */
export type Line = [number, number, number, number, number];
export interface Totals {
  rates: Record<RateKey, Record<string, Line>>;
  /** Assists FPL gave, and expected assists. */ assists: [number, number];
  /** Starts of 60 minutes or more, and all starts. */ p60: [number, number];
  /** Times a recent player came off the bench, and times he was on it. */ sub: [number, number];
  /** Home goals, away goals, matches. */ goals: [number, number, number];
}
/** The start-chance weights from earlier seasons, and how firmly those seasons fixed them. */
export interface StartPrior { w: number[]; h: number[][] }
export interface Learner { id: number; pos: Pos; cost: number }
/** Everything the model carries over from finished seasons. */
export interface Stored { seasons: string[]; games: number; totals: Totals; start: StartPrior }
export const memory = MEMORY as unknown as Stored;

const POS = [1, 2, 3, 4], empty = (): Totals => ({ rates: Object.fromEntries(RATES.map((k) => [k, Object.fromEntries(POS.map((p) => [p, [0, 0, 0, 0, 0]]))])) as unknown as Totals["rates"], assists: [0, 0], p60: [0, 0], sub: [0, 0], goals: [0, 0, 0] });

/** Adds up every finished match before a gameweek. */
export function totals(players: Learner[], history: Map<number, HistRow[]>, fixtures: Fixture[], before: number, costAt: (p: Learner, gw: number) => number = (p) => p.cost): Totals {
  const t = empty();
  for (const p of players) {
    const rows = (history.get(p.id) ?? []).filter((r) => r.gw < before);
    for (const r of rows) {
      if (r.min > 0) { const w = r.min / 90, x = costAt(p, r.gw) - 50; for (const k of RATES) { const l = t.rates[k][p.pos], y = r[k] / w; l[0] += w; l[1] += w * x; l[2] += w * y; l[3] += w * x * x; l[4] += w * x * y; } }
      t.assists[0] += r.a; t.assists[1] += r.xa; if (!r.fixtures.length) continue;
      if (r.starts > 0) { t.p60[1]++; if (r.min / r.fixtures.length >= 60) t.p60[0]++; }
      else if (rows.some((q) => q.gw < r.gw && q.gw >= r.gw - 3 && q.min > 0)) { t.sub[1]++; if (r.min > 0) t.sub[0]++; }
    }
  }
  for (const f of fixtures) if (f.finished && f.gw != null && f.gw < before && f.hs != null && f.as != null) { t.goals[0] += f.hs; t.goals[1] += f.as; t.goals[2]++; }
  return t;
}
/** Both sets of totals together. A weight above one trusts this season's matches more than older ones. */
export function add(a: Totals, b: Totals, w = 1): Totals {
  const sum = <T extends number[]>(x: T, y: T) => x.map((v, i) => v + w * y[i]) as T;
  return { rates: Object.fromEntries(RATES.map((k) => [k, Object.fromEntries(POS.map((p) => [p, sum(a.rates[k][p], b.rates[k][p])]))])) as unknown as Totals["rates"], assists: sum(a.assists, b.assists), p60: sum(a.p60, b.p60), sub: sum(a.sub, b.sub), goals: sum(a.goals, b.goals) };
}
const line = ([w, x, y, xx, xy]: Line) => { const d = w * xx - x * x, slope = d > 0 ? (w * xy - x * y) / d : 0; return { base: w ? (y - slope * x) / w : 0, slope }; };
export function constants(t: Totals, P: Params): Params {
  const g = t.goals;
  return { ...P, assistPerXa: t.assists[1] ? t.assists[0] / t.assists[1] : P.assistPerXa, p60: { ...P.p60, base: t.p60[1] ? t.p60[0] / t.p60[1] : P.p60.base }, sub: { ...P.sub, base: t.sub[1] ? t.sub[0] / t.sub[1] : P.sub.base },
    team: { ...P.team, mu: g[2] ? (g[0] + g[1]) / (2 * g[2]) : P.team.mu, home: g[1] ? Math.sqrt(g[0] / g[1]) : P.team.home },
    priors: Object.fromEntries(RATES.map((k) => [k, Object.fromEntries(POS.map((p) => { const l = t.rates[k][p]; return [p, l[0] ? line(l) : P.priors[k][p]]; }))])) as Params["priors"] };
}
/** Solves a small symmetric system. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; } }
  return M.map((r, i) => r[n] / r[i]);
}
export interface StartRow { x: number[]; y: number }
/** One line per player and gameweek: what was known before it, and whether he started. */
export function startRows(players: Learner[], history: Map<number, HistRow[]>, before: number, P: Params, costAt: (p: Learner, gw: number) => number = (p) => p.cost): StartRow[] {
  const out: StartRow[] = [];
  for (const p of players) { const rows = (history.get(p.id) ?? []).filter((r) => r.gw < before && r.fixtures.length > 0); for (const r of rows) if (r.gw >= 3) out.push({ x: startFeatures(rows.filter((q) => q.gw < r.gw), costAt(p, r.gw), p.pos, P), y: r.starts > 0 ? 1 : 0 }); }
  return out;
}
/** Moves the start-chance weights towards what this season's line-ups say, held back by how sure earlier seasons were. */
export function startWeights(prior: StartPrior, rows: StartRow[], trust = 1): StartPrior {
  const n = prior.w.length; let w = [...prior.w], h = prior.h;
  for (let it = 0; it < 8; it++) {
    const H = prior.h.map((r) => r.map((v) => v * trust)), g = H.map((r) => -r.reduce((a, v, j) => a + v * (w[j] - prior.w[j]), 0));
    for (const { x, y } of rows) { const q = sigmoid(x.reduce((a, v, j) => a + v * w[j], 0)), v = q * (1 - q); for (let a = 0; a < n; a++) { g[a] += (y - q) * x[a]; for (let b = 0; b < n; b++) H[a][b] += v * x[a] * x[b]; } }
    const step = solve(H, g); w = w.map((v, i) => v + step[i]); h = H; if (Math.max(...step.map(Math.abs)) < 1e-6) break;
  }
  return { w, h };
}

/** The model's settings after everything seen before a gameweek: two stored seasons plus this one so far. */
export function learn(P: Params, m: Stored, players: Learner[], history: Map<number, HistRow[]>, fixtures: Fixture[], before: number): Params {
  return { ...constants(add(m.totals, totals(players, history, fixtures, before)), P), start: { ...P.start, w: startWeights(m.start, startRows(players, history, before, P)).w } };
}
