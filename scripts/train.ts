/**
 * Fits model constants on finished seasons. The current season is held out and never used here.
 * Run: npx tsx scripts/train.ts 2024-25,2025-26 fplz-2 <output file>
 */
import { writeFileSync } from "node:fs";
import { season, inputAt, type Season } from "./archive";
import { forecast, startFeatures, sigmoid, type Params } from "../src/lib/model";

const P: Params = {
  version: process.argv[3] ?? "fplz-1", start: { w: [], half: 2, prior: 1 }, rate: { half: 14, kXg: 6, kXa: 6, kOther: 6, goalMix: 0.2 },
  team: { half: 12, k: 5, priorSlope: 0.2, home: 1.1, mu: 1.45, goalMix: 0.3 }, assistPerXa: 1, p60: { base: 0.85, k: 3 }, sub: { base: 0.3, k: 3 },
  priors: { xg: {}, xa: {}, saves: {}, dc: {}, bonus: {}, yc: {} },
};
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;

function priors(all: Season[]) {
  let g = 0, xa = 0, long = 0, st = 0, came = 0, bench = 0;
  for (const key of ["xg", "xa", "saves", "dc", "bonus", "yc"] as const) for (const pos of [1, 2, 3, 4]) {
    // Defensive contributions were not recorded in 2024-25, so that one prior needs a later season.
    const use = key === "dc" ? all.filter((s) => s.name >= "2025") : all; if (!use.length) throw new Error("Add 2025-26 for defensive contributions."); let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const src of use) for (const [id, rows] of src.history) for (const r of rows) {
      const p = src.at.get(r.gw)!.get(id)!; if (p.pos !== pos || !r.min) continue;
      const w = r.min / 90, x = p.cost - 50, y = r[key] / w; sw += w; sx += w * x; sy += w * y; sxx += w * x * x; sxy += w * x * y;
    }
    const slope = (sw * sxy - sx * sy) / (sw * sxx - sx * sx); P.priors[key][pos] = { base: r4((sy - slope * sx) / sw), slope: r4(slope) };
  }
  for (const s of all) for (const rows of s.history.values()) for (const r of rows) {
    g += r.a; xa += r.xa; const recent = rows.some((q) => q.gw < r.gw && q.gw >= r.gw - 3 && q.min > 0);
    if (r.starts) { st++; if (r.min / r.fixtures.length >= 60) long++; } else if (recent) { bench++; if (r.min) came++; }
  }
  P.assistPerXa = r4(g / xa); P.p60.base = r4(long / st); P.sub.base = r4(came / bench);
  let goals = 0, k = 0, h = 0, a = 0; for (const s of all) for (const f of s.fixtures) if (f.finished) { goals += f.hs! + f.as!; h += f.hs!; a += f.as!; k += 2; }
  P.team.mu = r4(goals / k); P.team.home = r4(Math.sqrt(h / a));
}
function fitStart(all: Season[]) {
  const X: number[][] = [], Y: number[] = [];
  for (const s of all) for (const gw of s.gws) if (gw >= 3) for (const p of s.at.get(gw)!.values()) {
    const past = s.history.get(p.id)!.filter((r) => r.gw < gw);
    X.push(startFeatures(past, p.cost, p.pos, P)); Y.push(p.starts > 0 ? 1 : 0);
  }
  // Newton steps for ridge logistic regression.
  let w = new Array(X[0].length).fill(0) as number[]; const d = w.length;
  for (let it = 0; it < 12; it++) {
    const H = Array.from({ length: d }, (_, i) => Array.from({ length: d + 1 }, (_, j) => (i === j ? 1 : 0) as number)); w.forEach((v, i) => { H[i][d] = -v; });
    X.forEach((x, i) => { const q = sigmoid(x.reduce((a, v, j) => a + v * w[j], 0)), v = q * (1 - q); for (let a = 0; a < d; a++) { H[a][d] += (Y[i] - q) * x[a]; for (let b = 0; b < d; b++) H[a][b] += v * x[a] * x[b]; } });
    for (let c = 0; c < d; c++) { let pv = c; for (let r = c; r < d; r++) if (Math.abs(H[r][c]) > Math.abs(H[pv][c])) pv = r; [H[c], H[pv]] = [H[pv], H[c]]; for (let r = 0; r < d; r++) if (r !== c) { const k = H[r][c] / H[c][c]; for (let j = c; j <= d; j++) H[r][j] -= k * H[c][j]; } }
    w = w.map((v, i) => v + H[i][d] / H[i][i]);
  }
  P.start.w = w.map(r4);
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
priors(all); fitStart(all);
let best = loss(all); console.log("start", best);
const grid: [string, number[], (v: number) => void, () => number][] = [
  ["team.k", [3, 5, 8, 12], (v) => { P.team.k = v; }, () => P.team.k], ["team.priorSlope", [0.1, 0.2, 0.3], (v) => { P.team.priorSlope = v; }, () => P.team.priorSlope],
  ["team.goalMix", [0, 0.3, 0.6], (v) => { P.team.goalMix = v; }, () => P.team.goalMix], ["rate.half", [8, 14, 25], (v) => { P.rate.half = v; }, () => P.rate.half],
  ["rate.kXg", [3, 6, 10, 16], (v) => { P.rate.kXg = v; }, () => P.rate.kXg], ["rate.kXa", [3, 6, 10, 16], (v) => { P.rate.kXa = v; }, () => P.rate.kXa],
  ["rate.kOther", [4, 8, 14], (v) => { P.rate.kOther = v; }, () => P.rate.kOther], ["rate.goalMix", [0, 0.2, 0.4], (v) => { P.rate.goalMix = v; }, () => P.rate.goalMix],
];
for (const [name, vals, set, get] of grid) { let keep = get(); for (const v of vals) { if (v === keep) continue; set(v); const l = loss(all); if (l < best - 1e-5) { best = l; keep = v; } } set(keep); console.log(name, keep, best.toFixed(4)); }
writeFileSync(process.argv[4] ?? "src/lib/model-params.json", JSON.stringify(P, null, 2) + "\n"); console.log(JSON.stringify(P));
