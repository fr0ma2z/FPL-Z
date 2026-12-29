import { realisedPoints, type Lineup } from "./lineup";
import type { Forecast, Player, Rules } from "./types";

/** Small seeded generator, so the same inputs always give the same answer. */
export function rng(seed: number): () => number {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function poisson(mean: number, r: () => number): number { const l = Math.exp(-mean); let k = 0, p = r(); while (p > l && k < 40) { k++; p *= r(); } return k; }

export interface Outcome { pts: number; min: number }
/**
 * Simulated gameweek points for a set of players. Team-mates share the same goals and opponents the same conceded goals,
 * so clean sheets and attacking returns move together. Every plan is scored on the same simulated matches.
 */
export function simulateGw(f: Forecast, players: Player[], gw: number, rules: Rules, sims: number, seed: number): Map<number, Outcome[]> {
  const r = rng(seed + gw * 7919), S = rules.scoring, out = new Map(players.map((p) => [p.id, [] as Outcome[]]));
  const matches = Object.values(f.matches).filter((m) => m.gw === gw).sort((a, b) => a.id - b.id);
  const sorted = [...players].sort((a, b) => a.id - b.id);
  for (let i = 0; i < sims; i++) {
    const acc = new Map(sorted.map((p) => [p.id, { pts: 0, min: 0 }]));
    for (const m of matches) {
      const goals = { h: poisson(m.lh, r), a: poisson(m.la, r) };
      for (const side of ["h", "a"] as const) {
        const club = side === "h" ? m.home : m.away, own = goals[side], opp = goals[side === "h" ? "a" : "h"];
        const squad = sorted.filter((p) => p.team === club).map((p) => {
          const q = f.players[p.id].sim[gw]?.find((x) => x.fixture === m.id); if (!q) return null;
          const start = r() < q.pStart, long = start && r() < q.p60s, on = start || r() < q.pSub;
          return { p, q, start, long, on, g: 0, a: 0 };
        }).filter((x) => x != null && x.on) as { p: Player; q: Forecast["players"][number]["sim"][number][number]; start: boolean; long: boolean; on: boolean; g: number; a: number }[];
        for (let g = 0; g < own; g++) {
          let u = r(), scorer = -1; for (const x of squad) { u -= x.q.goalShare; if (u < 0) { x.g++; scorer = x.p.id; break; } }
          let v = r(); for (const x of squad) { if (x.p.id === scorer) continue; v -= x.q.assistShare; if (v < 0) { x.a++; break; } }
        }
        for (const x of squad) {
          const pos = x.p.pos; let pts = (x.long ? S.long : S.short) + x.g * S.goal[pos] + x.a * S.assist;
          if (x.long && opp === 0) pts += S.cs[pos];
          if (x.start) { pts += S.concede[pos] * Math.floor(opp / 2); if (pos === 1) pts += Math.floor(poisson(x.q.saveRate, r) / S.savesPer); if (r() < x.q.dcProb) pts += S.dc[pos]; }
          const lift = x.g + x.a > 0 ? 2.2 : 0.55, b = x.q.bonus * lift; if (r() < Math.min(0.95, b / 2)) pts += 1 + Math.floor(r() * 3);
          if (r() < x.q.yellow) pts += S.yellow;
          const t = acc.get(x.p.id)!; t.pts += pts; t.min += x.long ? 80 : x.start ? 45 : 20;
        }
      }
    }
    for (const [id, o] of acc) out.get(id)!.push(o);
  }
  return out;
}

export interface Compared { sims: number; meanA: number; meanB: number; diff: number; se: number; pBetter: number; pSame: number; low: number; high: number }
/** Plan B against plan A on identical simulated matches. Lineups are fixed first; autosubs and the vice-captain apply. */
export function comparePlans(f: Forecast, players: Player[], a: Record<number, Lineup>, b: Record<number, Lineup>, hitB: number, rules: Rules, sims = 4000, seed = 20261229): Compared {
  const gws = Object.keys(a).map(Number), need = new Set(gws.flatMap((g) => [...a[g].xi, ...a[g].bench, ...b[g].xi, ...b[g].bench])), list = players.filter((p) => need.has(p.id));
  const da = new Array<number>(sims).fill(0), db = new Array<number>(sims).fill(-hitB);
  for (const gw of gws) { const o = simulateGw(f, list, gw, rules, sims, seed); for (let i = 0; i < sims; i++) { const of = (id: number) => o.get(id)![i]; da[i] += realisedPoints(a[gw], of, rules); db[i] += realisedPoints(b[gw], of, rules); } }
  const d = db.map((x, i) => x - da[i]).sort((x, y) => x - y), mean = (x: number[]) => x.reduce((p, q) => p + q, 0) / x.length, diff = mean(d);
  const sd = Math.sqrt(mean(d.map((x) => (x - diff) ** 2)));
  return { sims, meanA: mean(da), meanB: mean(db), diff, se: sd / Math.sqrt(sims), pBetter: d.filter((x) => x > 0).length / sims, pSame: d.filter((x) => x === 0).length / sims, low: d[Math.floor(sims * 0.1)], high: d[Math.floor(sims * 0.9)] };
}
