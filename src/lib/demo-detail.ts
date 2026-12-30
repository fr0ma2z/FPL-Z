import type { Files, Shot } from "./detail";
import type { HistoryMap } from "./normalize";
import { rng } from "./simulate";
import type { Snapshot } from "./types";

/** Invented match details for the demo, in step with its invented goals. */
export function demoFiles(s: Snapshot, history: HistoryMap): Files {
  const r = rng(11), sums: Files["sums"] = new Map(), shots: Files["shots"] = new Map(), weeks = new Set<number>(), by = new Map(s.fixtures.map((f) => [f.id, f]));
  for (const p of s.players) {
    const rows = (history.get(p.id) ?? []).filter((h) => h.min > 0), k = { 1: 0, 2: 0.35, 3: 0.8, 4: 1 }[p.pos], mine: Shot[] = [], min = rows.reduce((a, h) => a + h.min, 0); if (!min) continue;
    for (const h of rows) {
      weeks.add(h.gw); const f = by.get(h.fixtures[0]), home = f?.home === p.team, n = Math.max(h.g, Math.round((h.xg / 0.12) * (0.6 + r() * 0.8)));
      for (let i = 0; i < n; i++) { const goal = i < h.g, deep = Math.round((goal ? 4 + r() * 12 : 5 + r() * 23) * 10) / 10, wide = Math.round((34 + (r() - 0.5) * (14 + deep)) * 10) / 10, off = Math.abs(wide - 34), x = r(); mine.push({ gw: h.gw, foe: (home ? f?.away : f?.home) ?? 0, home, at: String(1 + Math.floor(r() * h.min)), deep, wide, xg: Math.round(Math.min(0.75, Math.max(0.02, 0.62 * Math.exp(-deep / 8) * (1 - off / 45))) * 100) / 100, end: goal ? "goal" : x < 0.35 ? "save" : x < 0.62 ? "block" : x < 0.66 ? "post" : "miss", how: r() < 0.64 ? "open" : r() < 0.7 ? "set" : "fast", with: r() < 0.18 && deep < 13 ? "head" : r() < 0.62 ? "right" : "left" }); }
    }
    mine.sort((a, b) => a.gw - b.gw || Number(a.at) - Number(b.at)); if (mine.length) shots.set(p.id, mine);
    const n90 = min / 90, some = (x: number) => Math.round(x * n90 * (0.7 + r() * 0.6)), keeper = p.pos === 1, n = { shots: mine.length, box: some(5 * k), made: some(1.5 * k), third: some(keeper ? 3 : 7), crosses: some(keeper ? 0 : 0.6), beaten: some(keeper ? 0 : 0.7), ...(keeper ? { prevented: Math.round((r() - 0.45) * n90 * 40) / 100, claims: some(0.8) } : {}), km: Math.round((keeper ? 5.4 : 10.6) * n90 * 1000), sprints: some(keeper ? 1 : 9) }, duel = some(8), high = some(3);
    sums.set(p.id, { n, min: Object.fromEntries(Object.keys(n).map((x) => [x, min])), duels: [Math.round(duel * 0.5), duel], air: [Math.round(high * 0.5), high], top: keeper ? 27 : 31 + Math.round(r() * 40) / 10, shots: mine.length, goals: rows.reduce((a, h) => a + h.g, 0) });
  }
  return { weeks: [...weeks].sort((a, b) => a - b), sums, shots };
}
