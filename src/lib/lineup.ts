import { POSITIONS, type Pos, type Rules } from "./types";

export interface Pick { id: number; pos: Pos; xp: number }
export interface Lineup { xi: number[]; bench: number[]; captain: number; vice: number; score: number; base: number; pos: Record<number, Pos> }

/** Best legal XI by expected points, captain counted `captainX` times. Bench is ordered for autosubs, goalkeeper first. */
export function bestXi(squad: Pick[], rules: Rules, captainX = 2): Lineup {
  const by = (a: Pick, b: Pick) => b.xp - a.xp || a.id - b.id;
  const groups = POSITIONS.map((p) => squad.filter((s) => s.pos === p).sort(by));
  let best: Pick[] | null = null, bestSum = -Infinity;
  const total = (g: Pick[], n: number) => { let s = 0; for (let i = 0; i < n; i++) s += g[i].xp; return s; };
  const r = rules.squad;
  for (let g = r[1].min; g <= Math.min(r[1].max, groups[0].length); g++)
    for (let d = r[2].min; d <= Math.min(r[2].max, groups[1].length); d++)
      for (let m = r[3].min; m <= Math.min(r[3].max, groups[2].length); m++) {
        const f = 11 - g - d - m; if (f < r[4].min || f > r[4].max || f > groups[3].length) continue;
        const sum = total(groups[0], g) + total(groups[1], d) + total(groups[2], m) + total(groups[3], f);
        if (sum > bestSum + 1e-9) { bestSum = sum; best = [...groups[0].slice(0, g), ...groups[1].slice(0, d), ...groups[2].slice(0, m), ...groups[3].slice(0, f)]; }
      }
  if (!best) throw new Error("This squad cannot field a legal XI.");
  const ordered = [...best].sort(by), inXi = new Set(best.map((p) => p.id));
  const bench = squad.filter((p) => !inXi.has(p.id)).sort((a, b) => Number(b.pos === 1) - Number(a.pos === 1) || by(a, b));
  return { xi: ordered.map((p) => p.id), bench: bench.map((p) => p.id), captain: ordered[0].id, vice: ordered[1].id, base: bestSum, score: bestSum + (captainX - 1) * ordered[0].xp, pos: Object.fromEntries(squad.map((p) => [p.id, p.pos])) };
}

/** Points FPL would award a lineup fixed before the deadline: autosubs in bench order, then vice-captain fallback. */
export function realisedPoints(l: Lineup, of: (id: number) => { pts: number; min: number }, rules: Rules, captainX = 2, benchBoost = false): number {
  const res = new Map([...l.xi, ...l.bench].map((id) => [id, of(id)]));
  const double = res.get(l.captain)!.min > 0 ? l.captain : res.get(l.vice)!.min > 0 ? l.vice : null;
  const extra = double == null ? 0 : (captainX - 1) * res.get(double)!.pts;
  if (benchBoost) return [...res.values()].reduce((a, r) => a + r.pts, 0) + extra;
  const on = [...l.xi], used = new Set<number>(), r = rules.squad;
  const legal = (ids: number[]) => POSITIONS.every((p) => { const n = ids.filter((i) => l.pos[i] === p).length; return n >= r[p].min && n <= r[p].max; });
  for (const id of l.xi) {
    if (res.get(id)!.min > 0) continue;
    const at = on.indexOf(id);
    for (const b of l.bench) {
      if (used.has(b) || res.get(b)!.min <= 0) continue;
      const next = [...on]; next[at] = b; if (!legal(next)) continue;
      on[at] = b; used.add(b); break;
    }
  }
  return on.reduce((a, id) => a + res.get(id)!.pts, 0) + extra;
}
