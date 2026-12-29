import { realisedPoints, type Lineup } from "./lineup";
import type { Rules } from "./types";
export interface LogEntry { id: string; savedAt: string; gw: number; verdict: string; headline: string; out: string | null; in: string | null; hit: number; forecastNet: number | null; source: string; hold: Lineup; plan: Lineup | null }
export interface Reviewed { hold: number; plan: number; diff: number; right: boolean }
/** Scores a saved decision against holding, using lineups fixed when it was saved. */
export function review(e: LogEntry, points: Record<string, { pts: number; min: number }>, rules: Rules): Reviewed | null {
  if (!e.plan) return null; const of = (id: number) => points[id] ?? { pts: 0, min: 0 };
  const hold = realisedPoints(e.hold, of, rules), plan = realisedPoints(e.plan, of, rules) - e.hit, diff = plan - hold;
  return { hold, plan, diff, right: e.verdict === "hold" ? diff <= 0 : diff > 0 };
}
