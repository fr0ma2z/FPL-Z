/** Plays every fixture of the forecast gameweeks many times with both squads, from one saved app snapshot. Run: npx tsx scripts/proof/next5.ts <snapshot.json> <out.json> [sims] */
import { readFileSync, writeFileSync } from "node:fs";
import { simulateGw } from "../../src/lib/simulate";
import type { Snapshot } from "../../src/lib/types";
const [file, out, n = "10000"] = process.argv.slice(2), s = JSON.parse(readFileSync(file, "utf8")) as Snapshot, SIMS = Number(n), f = s.forecast, club = new Map(s.clubs.map((c) => [c.id, c.name]));
const pois = (m: number, k: number) => { let p = Math.exp(-m); for (let i = 1; i <= k; i++) p *= m / i; return p; };
const matches = Object.values(f.matches).sort((a, b) => a.gw - b.gw || a.id - b.id).map((m) => {
  let h = 0, d = 0, a = 0, top = [0, 0, 0]; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const p = pois(m.lh, i) * pois(m.la, j); if (i > j) h += p; else if (i === j) d += p; else a += p; if (p > top[2]) top = [i, j, p]; }
  return { gw: m.gw, home: club.get(m.home), away: club.get(m.away), lh: m.lh, la: m.la, homeWin: h, draw: d, awayWin: a, csHome: Math.exp(-m.la), csAway: Math.exp(-m.lh), score: `${top[0]}-${top[1]}`, scoreP: top[2], kickoff: s.fixtures.find((x) => x.id === m.id)?.kickoff };
});
const live = s.players.filter((p) => f.gws.some((g) => (f.players[p.id].gws[g]?.pPlay ?? 0) > 0.02)), tot = new Map(live.map((p) => [p.id, new Int16Array(SIMS)])), gwMean: Record<number, Record<number, number>> = {};
for (const gw of f.gws) for (let done = 0; done < SIMS; done += 1000) { const o = simulateGw(f, live, gw, s.rules, 1000, 20261230 + done); for (const p of live) { const t = tot.get(p.id)!, v = o.get(p.id)!; let q = 0; for (let i = 0; i < 1000; i++) { t[done + i] += v[i].pts; q += v[i].pts; } (gwMean[p.id] ??= {})[gw] = (gwMean[p.id][gw] ?? 0) + q / SIMS; } }
const players = live.map((p) => { const t = [...tot.get(p.id)!].sort((a, b) => a - b), g = f.players[p.id].gws; return { id: p.id, name: p.name, club: club.get(p.team), pos: p.pos, cost: p.cost / 10, owned: p.owned, status: p.status, news: p.news, xp5: f.gws.reduce((a, w) => a + g[w].xp, 0), sim5: t.reduce((a, b) => a + b, 0) / SIMS, low: t[SIMS * 0.1], mid: t[SIMS * 0.5], high: t[SIMS * 0.9], start: g[f.gws[0]].pStart, byGw: f.gws.map((w) => g[w].xp), epNext: p.epNext }; });
writeFileSync(out, JSON.stringify({ asOf: s.asOf, sims: SIMS, gws: f.gws, gw18: s.fixtures.filter((x) => x.gw === 18).map((x) => x.finished), matches, players }));
