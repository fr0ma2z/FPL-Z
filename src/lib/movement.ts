export interface Snap { at: number; event: number; in: number; out: number; cost: number }
export interface Delta { hours: number; minutes: number; in: number; out: number; cost: number }
/**
 * Change in transfer counts against the snapshot nearest to `hours` ago. Null when there is a gap, the gameweek changed,
 * or a counter fell, because FPL resets its counters at every deadline.
 */
export function delta(rows: Snap[], hours: number): Delta | null {
  if (rows.length < 2) return null; const s = [...rows].sort((a, b) => a.at - b.at), now = s[s.length - 1], want = now.at - hours * 3_600_000;
  const old = s.slice(0, -1).reduce((a, b) => (Math.abs(b.at - want) < Math.abs(a.at - want) ? b : a));
  if (Math.abs(old.at - want) > hours * 3_600_000 * 0.25 || old.event !== now.event) return null;
  const between = s.filter((x) => x.at >= old.at); for (let i = 1; i < between.length; i++) if (between[i].in < between[i - 1].in || between[i].out < between[i - 1].out) return null;
  return { hours, minutes: Math.round((now.at - old.at) / 60_000), in: now.in - old.in, out: now.out - old.out, cost: now.cost - old.cost };
}
