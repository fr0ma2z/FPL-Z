import { advise, settleLineup, type Advice } from "./advice";
import { pointsFrom, type Manager, type Move } from "./decision";
import type { Lineup } from "./lineup";
import type { Snapshot } from "./types";

/** The same team sheet with one player replaced, so a lineup can be compared as if the transfer were already made. */
export function swapIn(l: Lineup, { out, in: inn }: Move): Lineup {
  const f = (i: number) => (i === out ? inn : i);
  return { ...l, xi: l.xi.map(f), bench: l.bench.map(f), captain: f(l.captain), vice: f(l.vice), pos: { ...l.pos, [inn]: l.pos[out] } };
}
/**
 * The one answer the whole app shows. Transfers are judged over every forecast gameweek, lineup and captain over the next one.
 * When a transfer is suggested, `was` and `lineup` both have it made, so the lineup is the team to copy into FPL.
 */
export interface Answer { gw: number; gws: number[]; advice: Advice; act: boolean; first: Move[]; was: Lineup | null; lineup: Lineup; close: { in: number; out: number }[] }
export function answer(s: Snapshot, m: Manager, now: number): Answer | { blocked: string[] } {
  const gws = s.forecast.gws, gw = gws[0], advice = advise(s, m, "fplz", gws, now), { decision: d, hold, top } = advice;
  if (d.verdict === "blocked" || !hold) return { blocked: d.missing_inputs };
  const pts = pointsFrom(s, "fplz"), held = new Set(m.squad.map((x) => x.id)), sheet = m.picked && [...m.picked.lineup.xi, ...m.picked.lineup.bench].every((i) => held.has(i)) ? m.picked.lineup : null;
  const act = d.verdict !== "hold" && !!top, was = sheet && act ? swapIn(sheet, top.move) : sheet, best = act ? top.lineup : hold.lineups[gw];
  const { lineup, close } = was ? settleLineup(was, best, (i) => pts(i, gw) ?? 0) : { lineup: best, close: [] };
  return { gw, gws, advice, act, first: act ? [top.move] : [], was, lineup, close };
}
