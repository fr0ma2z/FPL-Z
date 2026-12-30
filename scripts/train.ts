/**
 * Fits the model on finished seasons. The current season is held out and never used here: the app learns it by itself.
 * Run: npx tsx scripts/train.ts 2024-25,2025-26 fplz-3 <folder>. Writes model-params.json and model-memory.json.
 */
import { writeFileSync } from "node:fs";
import { season, inputAt, type Season } from "./archive";
import { forecast, type Params } from "../src/lib/model";
import { add, constants, startRows, startWeights, totals, type Learner, type StartRow, type Stored, type Totals } from "../src/lib/learn";

const P: Params = {
  version: process.argv[3] ?? "fplz-1", start: { w: [], half: 2, prior: 1 }, rate: { half: 14, kXg: 6, kXa: 6, kOther: 6, goalMix: 0.2 },
  team: { half: 12, k: 5, priorSlope: 0.2, home: 1.1, mu: 1.45, goalMix: 0.3 }, assistPerXa: 1, p60: { base: 0.85, k: 3 }, sub: { base: 0.3, k: 3 },
  priors: { xg: {}, xa: {}, saves: {}, dc: {}, bonus: {}, yc: {} },
};
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;

const people = (s: Season): Learner[] => { const m = new Map<number, Learner>(); for (const g of s.at.values()) for (const p of g.values()) m.set(p.id, { id: p.id, pos: p.pos, cost: p.cost }); return [...m.values()]; };
const costIn = (s: Season) => (p: Learner, gw: number) => s.at.get(gw)?.get(p.id)?.cost ?? p.cost;
/** Both seasons as running totals. The app adds the current season's to these by itself after every match. */
function stored(all: Season[]): Stored {
  let t: Totals | null = null, games = 0; const rows: StartRow[] = [];
  for (const s of all) {
    const x = totals(people(s), s.history, s.fixtures, 99, costIn(s)); rows.push(...startRows(people(s), s.history, 99, P, costIn(s))); for (const r of s.history.values()) games += r.filter((q) => q.min > 0).length;
    // Defensive contributions were not recorded in 2024-25, so that one line needs a later season.
    if (s.name < "2025") for (const pos of [1, 2, 3, 4]) x.rates.dc[pos] = [0, 0, 0, 0, 0]; t = t ? add(t, x) : x;
  }
  const n = 8, start = startWeights({ w: new Array(n).fill(0), h: Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))) }, rows);
  return { seasons: all.map((s) => s.name), games, totals: JSON.parse(JSON.stringify(t, (_, v) => (typeof v === "number" ? r4(v) : v))), start: { w: start.w.map(r4), h: start.h.map((r) => r.map((v) => Math.round(v * 100) / 100)) } };
}
function loss(all: Season[]): number {
  let e = 0, k = 0;
  for (const s of all) for (const gw of s.gws) if (gw >= 4 && gw % 2 === 0) {
    const f = forecast(inputAt(s, gw), P);
    for (const p of s.at.get(gw)!.values()) if (p.cost >= 45 && f.players[p.id].gws[gw].pPlay > 0.2) { e += (f.players[p.id].gws[gw].xp - p.pts) ** 2; k++; }
  }
  return Math.sqrt(e / k);
}
const all = await Promise.all((process.argv[2] ?? "2024-25,2025-26").split(",").map(season));
const S = stored(all), rounded = JSON.parse(JSON.stringify(constants(S.totals, P), (_, v) => (typeof v === "number" ? r4(v) : v))) as Params; Object.assign(P, rounded, { start: { ...P.start, w: S.start.w } });
let best = loss(all); console.log("start", best);
const grid: [string, number[], (v: number) => void, () => number][] = [
  ["team.k", [3, 5, 8, 12], (v) => { P.team.k = v; }, () => P.team.k], ["team.priorSlope", [0.1, 0.2, 0.3], (v) => { P.team.priorSlope = v; }, () => P.team.priorSlope],
  ["team.goalMix", [0, 0.3, 0.6], (v) => { P.team.goalMix = v; }, () => P.team.goalMix], ["rate.half", [8, 14, 25], (v) => { P.rate.half = v; }, () => P.rate.half],
  ["rate.kXg", [3, 6, 10, 16], (v) => { P.rate.kXg = v; }, () => P.rate.kXg], ["rate.kXa", [3, 6, 10, 16], (v) => { P.rate.kXa = v; }, () => P.rate.kXa],
  ["rate.kOther", [4, 8, 14], (v) => { P.rate.kOther = v; }, () => P.rate.kOther], ["rate.goalMix", [0, 0.2, 0.4], (v) => { P.rate.goalMix = v; }, () => P.rate.goalMix],
];
for (const [name, vals, set, get] of grid) { let keep = get(); for (const v of vals) { if (v === keep) continue; set(v); const l = loss(all); if (l < best - 1e-5) { best = l; keep = v; } } set(keep); console.log(name, keep, best.toFixed(4)); }
const dir = process.argv[4] ?? "src/lib"; writeFileSync(`${dir}/model-params.json`, JSON.stringify(P, null, 2) + "\n"); writeFileSync(`${dir}/model-memory.json`, JSON.stringify(S) + "\n"); console.log(JSON.stringify(P));
