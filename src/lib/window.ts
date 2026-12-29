import type { HistRow } from "./types";
/** What a player did over a stretch of gameweeks. Weeks they missed count as zero, so totals compare fairly. */
export interface Totals { games: number; min: number; starts: number; g: number; a: number; xg: number; xa: number; xgi: number; xgc: number; cs: number; dc: number; saves: number; bonus: number; pts: number }
export const LASTS = [3, 5, 10] as const;
export function totals(rows: HistRow[], gws: number[]): Totals {
  const t: Totals = { games: 0, min: 0, starts: 0, g: 0, a: 0, xg: 0, xa: 0, xgi: 0, xgc: 0, cs: 0, dc: 0, saves: 0, bonus: 0, pts: 0 }, on = new Set(gws);
  for (const r of rows) if (on.has(r.gw)) { t.games += r.fixtures.length; t.xgi += r.xg + r.xa; for (const k of ["min", "starts", "g", "a", "xg", "xa", "xgc", "cs", "dc", "saves", "bonus", "pts"] as const) t[k] += r[k]; }
  return t;
}
/** The last n finished gameweeks, or all of them for 0. */
export const lastGws = (finished: number[], n: number) => { const l = [...finished].sort((a, b) => a - b); return n ? l.slice(-n) : l; };
export function windowAll(history: Iterable<[number, HistRow[]]>, gws: number[]): Record<number, Totals> { const o: Record<number, Totals> = {}; for (const [id, r] of history) { const t = totals(r, gws); for (const k of ["xg", "xa", "xgi", "xgc"] as const) t[k] = Math.round(t[k] * 100) / 100; o[id] = t; } return o; }
/** "Gameweeks 13 to 17", or one gameweek by name. */
export const span = (g: number[]) => (!g.length ? "No gameweeks yet" : g.length === 1 ? `Gameweek ${g[0]}` : `Gameweeks ${g[0]} to ${g[g.length - 1]}`);
