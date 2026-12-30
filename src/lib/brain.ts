/** The heavy sums. They run beside the page, in a worker, so a tap is never kept waiting. */
import { advise, type Decision } from "./advice";
import { answer, type Answer } from "./answer";
import { chipOptions, fresh, multiPlan, planPoints, pointsFrom, singles, type ChipView, type Manager, type Move, type MultiPlan, type Option } from "./decision";
import { comparePlans } from "./simulate";
import type { Snapshot } from "./types";

export interface Planned { hold: MultiPlan; best: MultiPlan; chips: ChipView[] }
export interface Tried { decision: Decision; top: Option | null }
/** The best swap that involves one player: buying him, or replacing him if he is owned. `why` says what stops it when there is none. */
export interface Checked { owned: boolean; option: Option | null; better: number; why: string }
export interface Jobs {
  answer: { ask: { m: Manager; now: number }; get: Answer | { blocked: string[] } };
  plan: { ask: { m: Manager; weeks: number; first: Move[] }; get: Planned };
  /** One move judged over the next 1, 3 and 5 gameweeks. */
  over: { ask: { m: Manager; now: number; move: Move }; get: { weeks: number; gain: number | null; better: number | null }[] };
  try: { ask: { m: Manager; now: number; move: Move }; get: Tried };
  check: { ask: { m: Manager; id: number }; get: Checked };
}
function check(s: Snapshot, { m: x, id }: { m: Manager; id: number }): Checked {
  const gws = s.forecast.gws, by = new Map(s.players.map((p) => [p.id, p])), p = by.get(id)!, m = { ...x, excludes: x.excludes.filter((i) => i !== id) }, owned = m.squad.some((o) => o.id === id), last = fresh(s, m, gws[0]);
  const { hold, options } = singles(s, m, "fplz", gws, { includeDoubtful: !owned, only: (out, into) => (owned ? out : into) === id }), o = options[0] ?? null;
  if (!o) {
    const same = m.squad.filter((q) => by.get(q.id)?.pos === p.pos), most = Math.max(...same.map((q) => q.sell)) + m.bank, sale = m.recent?.find((t) => t.out === id);
    return { owned, option: null, better: 0, why: owned ? (m.locks.includes(id) ? "You asked to keep him." : last.bought.has(id) ? "You bought him in the last two gameweeks." : "Nobody better fits your money.") : last.sold.has(id) && sale ? `You sold him for Gameweek ${sale.gw}.` : p.cost > most ? `He costs £${((p.cost - most) / 10).toFixed(1)}m more than you can spend.` : !p.eligible ? "FPL does not allow buying him now." : `You already have ${s.rules.clubLimit} players from his club.` };
  }
  const plan = planPoints(m.squad.map((q) => (q.id === o.move.out ? o.move.in : q.id)), gws, pointsFrom(s, "fplz"), by, s.rules)!;
  return { owned, option: o, better: comparePlans(s.forecast, s.players, hold.lineups, plan.lineups, o.hit, s.rules, 2000).pBetter, why: "" };
}
export type Kind = keyof Jobs;
const RUN: { [K in Kind]: (s: Snapshot, a: Jobs[K]["ask"]) => Jobs[K]["get"] } = {
  // The full list of legal moves is thousands long and only its first line is ever shown.
  answer: (s, a) => { const r = answer(s, a.m, a.now); return "blocked" in r ? r : { ...r, advice: { ...r.advice, options: [] } }; },
  plan: (s, a) => { const g = s.forecast.gws.slice(0, a.weeks), { hold, best } = multiPlan(s, a.m, g, { first: a.first }); return { hold, best, chips: chipOptions(s, a.m, g) }; },
  over: (s, a) => [1, 3, 5].map((weeks) => { const d = advise(s, a.m, "fplz", s.forecast.gws.slice(0, weeks), a.now, a.move).decision; return { weeks, gain: d.net_gain, better: d.simulation?.pBetter ?? null }; }),
  check,
  try: (s, a) => { const r = advise(s, a.m, "fplz", s.forecast.gws, a.now, a.move); return { decision: r.decision, top: r.top }; },
};
export const work = <K extends Kind>(s: Snapshot, kind: K, ask: Jobs[K]["ask"]): Jobs[K]["get"] => RUN[kind](s, ask);
