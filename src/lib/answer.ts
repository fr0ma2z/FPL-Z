import { advise, settleLineup, type Advice } from "./advice";
import { pointsFrom, type Manager, type Move, type Plan } from "./decision";
import type { Lineup } from "./lineup";
import type { Snapshot } from "./types";

/** The one answer the whole app shows. Transfers are judged over every forecast gameweek, lineup and captain over the next one. */
export interface Answer { gw: number; gws: number[]; advice: Advice; act: boolean; first: Move[]; was: Lineup | null; lineup: Lineup; close: { in: number; out: number }[]; shown: Plan }
export function answer(s: Snapshot, m: Manager, now: number): Answer | { blocked: string[] } {
  const gws = s.forecast.gws, gw = gws[0], advice = advise(s, m, "fplz", gws, now), { decision: d, hold, top } = advice;
  if (d.verdict === "blocked" || !hold) return { blocked: d.missing_inputs };
  const pts = pointsFrom(s, "fplz"), held = new Set(m.squad.map((x) => x.id)), was = m.picked && [...m.picked.lineup.xi, ...m.picked.lineup.bench].every((i) => held.has(i)) ? m.picked.lineup : null;
  const { lineup, close } = was ? settleLineup(was, hold.lineups[gw], (i) => pts(i, gw) ?? 0) : { lineup: hold.lineups[gw], close: [] }, act = d.verdict !== "hold" && !!top;
  return { gw, gws, advice, act, first: act ? [top.move] : [], was, lineup, close, shown: { ...hold, lineups: { ...hold.lineups, [gw]: lineup } } };
}
