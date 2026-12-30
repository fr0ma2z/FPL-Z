import { advise, lineupChanges, MIN_GAIN, settleLineup, type Advice } from "./advice";
import { buyable, pointsFrom, type Before, type Manager, type Move } from "./decision";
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
export interface Answer { gw: number; gws: number[]; advice: Advice; act: boolean; first: Move[]; was: Lineup | null; lineup: Lineup; close: { in: number; out: number }[]; /** The person has already set this gameweek and nothing has happened since. */ done: boolean }
export function answer(s: Snapshot, m: Manager, now: number): Answer | { blocked: string[] } {
  const gws = s.forecast.gws, gw = gws[0], advice = advise(s, m, "fplz", gws, now), { decision: d, hold, top } = advice;
  if (d.verdict === "blocked" || !hold) return { blocked: d.missing_inputs };
  const pts = pointsFrom(s, "fplz"), xp = (i: number) => pts(i, gw) ?? 0, held = new Set(m.squad.map((x) => x.id)), mine = (l?: Lineup) => (l && [...l.xi, ...l.bench].every((i) => held.has(i)) ? l : null);
  const set = m.set?.gw === gw ? mine(m.set.lineup) : null, own = (m.recent ?? []).filter((x) => x.gw === gw).reverse(), sheet = set ?? mine(m.picked && own.reduce(swapIn, m.picked.lineup));
  // Once the person has copied the team into FPL, only news about one of the eleven is a reason to suggest another transfer.
  const hurt = new Set(s.players.filter((p) => !buyable(p)).map((p) => p.id)), quiet = !!set && !set.xi.some((i) => hurt.has(i));
  const act = d.verdict !== "hold" && !!top && !quiet, was = sheet && act ? swapIn(sheet, top.move) : sheet, best = act ? top.lineup : hold.lineups[gw];
  const { lineup: l, close } = was ? settleLineup(was, best, xp) : { lineup: best, close: [] };
  // The same goes for the armband: a captain already chosen stays unless another is clearly better.
  const keep = quiet && l.captain !== set.captain && l.xi.includes(set.captain) && xp(l.captain) - xp(set.captain) < MIN_GAIN;
  const lineup = keep ? { ...l, captain: set.captain, vice: l.captain, score: l.score - xp(l.captain) + xp(set.captain) } : l;
  return { gw, gws, advice, act, first: act ? [top.move] : [], was, lineup, close, done: quiet };
}
/** How many starters the person has to change by hand, once the transfer is made. */
export const swaps = (r: Answer, xp: (id: number) => number) => (r.was ? lineupChanges(r.was, r.lineup, xp) : []);
/** The team as it stood, before any of the changes. */
export const untouched = (r: Answer): Lineup | null => (r.was && r.act ? swapIn(r.was, { out: r.first[0].in, in: r.first[0].out }) : r.was);
/** Points expected from an eleven with the captain counted twice. */
export const worth = (l: Lineup, xp: (id: number) => number) => l.xi.reduce((a, i) => a + xp(i), xp(l.captain));
/** Nothing left to do: the team they have is the team the app would pick. */
export const settled = (r: Answer) => !r.act && !!r.was && r.was.captain === r.lineup.captain && r.lineup.xi.every((i) => r.was!.xi.includes(i));
/** The person has copied the answer into FPL. The squad, bank and free transfers move with it, so the next answer starts from there. What it was before is kept, for a tap by mistake. */
export function carryOut(m: Manager, r: Answer, s: Snapshot, now: string, log: string): Manager {
  const { squad, bank, free, made, locks, recent } = m, set = { gw: r.gw, lineup: r.lineup, log, before: { squad, bank, free, made, locks, recent, set: m.set } }, o = r.act ? r.advice.top : null; if (!o) return { ...m, set };
  const cost = s.players.find((p) => p.id === o.move.in)!.cost;
  return { ...m, set, bank: o.bank, free: Math.max(0, free - 1), made: made + 1, squad: squad.map((x) => (x.id === o.move.out ? { id: o.move.in, sell: cost } : x)), locks: locks.filter((i) => i !== o.move.out), recent: [{ ...o.move, gw: r.gw, time: now }, ...(recent ?? [])] };
}
/** A transfer the person made on FPL on their own. FPL keeps it private until the deadline, so they add it here and everything starts from the new squad. */
export function addTransfer(m: Manager, move: Move, s: Snapshot, now: string): Manager {
  const { squad, bank, free, made, locks, recent, set } = m, cost = s.players.find((p) => p.id === move.in)!.cost, sell = squad.find((x) => x.id === move.out)!.sell;
  return { ...m, squad: squad.map((x) => (x.id === move.out ? { id: move.in, sell: cost } : x)), bank: bank + sell - cost, free: Math.max(0, free - 1), made: made + 1, locks: locks.filter((i) => i !== move.out), set: set && { ...set, lineup: swapIn(set.lineup, move) }, recent: [{ out: move.out, in: move.in, gw: s.nextGw!, time: now, was: { squad, bank, free, made, locks, recent, set } }, ...(recent ?? [])] };
}
/** Puts a squad back as it was. Every field is named, because a field that was empty is missing from the copy saved on the phone. */
const back = (m: Manager, { squad, bank, free, made, locks, recent, set }: Before): Manager => ({ ...m, squad, bank, free, made, locks, recent, set });
/** Takes back the newest transfer added by hand. */
export const dropTransfer = (m: Manager): Manager => (m.recent?.[0]?.was ? back(m, m.recent[0].was) : m);
/** Takes back everything the person said they had set. */
export const undo = (m: Manager): Manager => (m.set?.before ? back(m, m.set.before) : { ...m, set: undefined });
