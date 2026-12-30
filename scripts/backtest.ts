/**
 * Chronological backtest on held-out seasons. Every forecast sees only gameweeks before its deadline.
 * Writes aggregate results to src/lib/backtest.json, which the Track record screen shows.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { season, inputAt, type Season, type GwPlayer } from "./archive";
import { learn, memory } from "../src/lib/learn";
import { forecast, type Params } from "../src/lib/model";
import CURRENT from "../src/lib/model-params.json" with { type: "json" };
import { bestXi, realisedPoints } from "../src/lib/lineup";
import type { Pos, Rules } from "../src/lib/types";

/**
 * The archive's xP column cannot be used: it was saved after each gameweek and already contains that gameweek's points.
 * (Correlation with 30-day form is 0.85-1.00 when the target week is included, and lower in 29 of 33 weeks of 2024-25 when it is not.)
 * "form" rebuilds the public recipe behind FPL's estimate, the 30-day average, from earlier gameweeks only.
 */
type Src = "fplz" | "form" | "last5";
const SRCS: Src[] = ["fplz", "form", "last5"];
const LABEL: Record<string, string> = { fplz: "FPL Z model", form: "FPL-style form (rebuilt)", last5: "Last-five average", bought: "Most-bought player", hold: "Never transfer" };
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const se = (a: number[]) => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, a.length - 1) / a.length); };
function rng(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** PARAMS=<file> tests another fit without changing the app. */
const P = (process.env.PARAMS ? JSON.parse(readFileSync(process.env.PARAMS, "utf8")) : CURRENT) as unknown as Params;
interface Row { id: number; gw: number; pos: Pos; pts: number; start: number; min: number; pStart: number; p60: number; xMin: number; recent: boolean; est: Record<Src, number> }
function build(s: Season): Row[] {
  const out: Row[] = [];
  for (const gw of s.gws) {
    if (gw < 4) continue;
    // The settings are learned again before every gameweek, exactly as the live app does it.
    const seen = inputAt(s, gw), f = forecast(seen, learn(P, memory, seen.players, seen.history, seen.fixtures, gw));
    for (const p of s.at.get(gw)!.values()) {
      const q = f.players[p.id].gws[gw], h = s.history.get(p.id)!, games = h.find((r) => r.gw === gw)!.fixtures.length;
      const avg = (k: number, minGames: boolean) => { const past = h.filter((r) => r.gw < gw && r.gw >= gw - k && (!minGames || r.min > 0)); return games * past.reduce((a, r) => a + r.pts, 0) / Math.max(1, past.reduce((a, r) => a + r.fixtures.length, 0)); };
      out.push({ id: p.id, gw, pos: p.pos, pts: p.pts, start: p.starts > 0 ? 1 : 0, min: p.min, pStart: q.pStart, p60: q.p60, xMin: q.xMin, recent: h.some((r) => r.gw < gw && r.gw >= gw - 4 && r.min > 0), est: { fplz: q.xp, form: avg(4, false), last5: avg(5, true) } });
    }
  }
  return out;
}
function squad(s: Season, gw: number, rand: () => number, rules: Rules): number[] {
  // A plausible starting 15: random regulars within £100m and the club limit.
  const pool = [...s.at.get(gw)!.values()].filter((p) => s.history.get(p.id)!.filter((r) => r.gw < gw && r.gw >= gw - 3 && r.starts > 0).length >= 2);
  for (;;) {
    const ids: GwPlayer[] = [];
    for (const pos of [1, 2, 3, 4] as Pos[]) { const c = pool.filter((p) => p.pos === pos); while (ids.filter((p) => p.pos === pos).length < rules.squad[pos].select) { const p = c[Math.floor(rand() * c.length)]; if (!ids.includes(p) && ids.filter((q) => q.team === p.team).length < 3) ids.push(p); } }
    const cost = ids.reduce((a, p) => a + p.cost, 0); if (cost <= 1000 && cost >= 900) return ids.map((p) => p.id);
  }
}
function manage(s: Season, start: number[], from: number, est: Map<number, Map<number, Record<Src, number>>>, policy: Src | "bought" | "hold", gws: number[]) {
  let ids = [...start]; const pay = new Map(ids.map((i) => [i, s.at.get(from)!.get(i)!.cost]));
  let bank = 1000 - [...pay.values()].reduce((a, b) => a + b, 0), free = 1, total = 0, moves = 0, heldRight = 0, heldAll = 0;
  const src: Src = policy === "bought" || policy === "hold" ? "fplz" : policy;
  for (const gw of gws) {
    const now = s.at.get(gw)!; const xp = (id: number, k: Src = src) => est.get(gw)!.get(id)?.[k] ?? 0;
    const info = (id: number) => now.get(id) ?? { id, pos: posOf(s, id), team: -id, cost: pay.get(id)! };
    if (policy !== "hold") {
      const base = bestXi(ids.map((i) => ({ id: i, pos: info(i).pos, xp: xp(i) })), s.rules).score;
      let top: { out: number; in: number; gain: number; cost: number; sale: number } | null = null;
      const cand = [...now.values()].filter((p) => !ids.includes(p.id)).sort((a, b) => (policy === "bought" ? b.transfersIn - a.transfersIn : xp(b.id) - xp(a.id))).slice(0, policy === "bought" ? 1 : 30);
      for (const c of cand) for (const o of ids) {
        const oi = info(o); if (oi.pos !== c.pos) continue; const bought = pay.get(o)!, sale = oi.cost > bought ? bought + Math.floor((oi.cost - bought) / 2) : oi.cost;
        if (c.cost > sale + bank || ids.filter((i) => i !== o && info(i).team === c.team).length >= 3) continue;
        const gain = policy === "bought" ? -xp(o) + 100 : bestXi(ids.map((i) => (i === o ? { id: c.id, pos: c.pos, xp: xp(c.id) } : { id: i, pos: info(i).pos, xp: xp(i) })), s.rules).score - base;
        if (!top || gain > top.gain) top = { out: o, in: c.id, gain, cost: c.cost, sale };
      }
      // One free move a week at most; hold and roll when the forecast gain is under half a point.
      if (top && top.gain > 0.5 && free > 0) { bank += top.sale - top.cost; pay.delete(top.out); pay.set(top.in, top.cost); ids = ids.map((i) => (i === top!.out ? top!.in : i)); free--; moves++; }
      else if (top) { heldAll++; const y = (i: number) => now.get(i)?.pts ?? 0; if (y(top.in) <= y(top.out)) heldRight++; }
      free = Math.min(5, free + 1);
    }
    const xi = bestXi(ids.map((i) => ({ id: i, pos: info(i).pos, xp: xp(i) })), s.rules);
    total += realisedPoints(xi, (i) => ({ pts: now.get(i)?.pts ?? 0, min: now.get(i)?.min ?? 0 }), s.rules);
  }
  return { total, moves, heldRight, heldAll };
}
const posOf = (s: Season, id: number): Pos => { for (const g of s.at.values()) { const p = g.get(id); if (p) return p.pos; } throw new Error("unknown player"); };

async function run(name: string) {
  const s = await season(name), rows = build(s), gws = s.gws.filter((g) => g >= 4);
  // Everyone with league minutes in the previous four gameweeks. Injury flags are not archived, so every method is blind to them.
  const pool = rows.filter((r) => r.recent);
  const err = (k: Src, sel = pool) => ({ rmse: r3(Math.sqrt(mean(sel.map((r) => (r.est[k] - r.pts) ** 2)))), mae: r3(mean(sel.map((r) => Math.abs(r.est[k] - r.pts)))) });
  const accuracy = SRCS.map((k) => ({ id: k, label: LABEL[k], ...err(k), top: r3(mean(gws.flatMap((g) => pool.filter((r) => r.gw === g).sort((a, b) => b.est[k] - a.est[k]).slice(0, 20).map((r) => r.pts)))) }));
  const diffs = gws.map((g) => { const x = pool.filter((r) => r.gw === g); return mean(x.map((r) => (r.est.form - r.pts) ** 2 - (r.est.fplz - r.pts) ** 2)); });
  const byPos = ([1, 2, 3, 4] as Pos[]).map((pos) => { const sel = pool.filter((r) => r.pos === pos); return { pos, n: sel.length, fplz: err("fplz", sel).rmse, form: err("form", sel).rmse }; });
  const cal = [0, 1, 2, 3, 4, 5, 6].map((lo) => { const x = pool.filter((r) => r.est.fplz >= lo && r.est.fplz < (lo === 6 ? 99 : lo + 1)); return { from: lo, n: x.length, forecast: r3(mean(x.map((r) => r.est.fplz))), actual: r3(mean(x.map((r) => r.pts))) }; }).filter((x) => x.n >= 20);
  const all = rows.filter((r) => gws.includes(r.gw)), base = mean(pool.map((r) => r.start)), base60 = mean(pool.map((r) => (r.min >= 60 ? 1 : 0)));
  const minutes = { n: pool.length, brierStart: r3(mean(pool.map((r) => (r.pStart - r.start) ** 2))), brierStartBase: r3(base * (1 - base)), brier60: r3(mean(pool.map((r) => (r.p60 - (r.min >= 60 ? 1 : 0)) ** 2))), brier60Base: r3(base60 * (1 - base60)), mae: r3(mean(pool.map((r) => Math.abs(r.xMin - r.min)))) };
  const est = new Map<number, Map<number, Record<Src, number>>>(); for (const r of all) { const m = est.get(r.gw) ?? new Map(); est.set(r.gw, m); m.set(r.id, r.est); }
  const rand = rng(2026), N = 60, starts = Array.from({ length: N }, () => squad(s, gws[0], rand, s.rules));
  const pol = (["hold", "bought", "last5", "form", "fplz"] as const).map((p) => ({ p, res: starts.map((q) => manage(s, q, gws[0], est, p, gws)) }));
  const hold = pol[0].res.map((r) => r.total);
  const season_ = pol.map(({ p, res }) => { const d = res.map((r, i) => r.total - hold[i]); return { id: p, label: LABEL[p], perGw: r3(mean(res.map((r) => r.total)) / gws.length), vsHold: r3(mean(d) / gws.length), moves: r3(mean(res.map((r) => r.moves))), holdCorrect: p === "hold" || p === "bought" ? null : r3(res.reduce((a, r) => a + r.heldRight, 0) / Math.max(1, res.reduce((a, r) => a + r.heldAll, 0))), holds: res.reduce((a, r) => a + r.heldAll, 0) }; });
  const gap = pol[4].res.map((r, i) => (r.total - pol[3].res[i].total) / gws.length);
  return { season: name, gws: [gws[0], gws[gws.length - 1]], gwCount: gws.length, n: pool.length, accuracy, mseGainVsForm: { mean: r3(mean(diffs)), se: r3(se(diffs)) }, byPos, calibration: cal, minutes, squads: N, managers: season_, managerGapVsForm: { mean: r3(mean(gap)), spread: r3(Math.sqrt(mean(gap.map((x) => (x - mean(gap)) ** 2)))) } };
}
const seasons = await Promise.all((process.env.SEASONS ?? "2026-27").split(",").map(run));
const out = { model: P.version, trainedOn: "2024-25 and 2025-26", source: "vaastav/Fantasy-Premier-League (MIT) and FPL", seasons };
if (process.argv.includes("--write")) writeFileSync("src/lib/backtest.json", JSON.stringify(out, null, 2) + "\n");
for (const s of seasons) { console.log(`\n${s.season} GW${s.gws.join("-")} (${s.gwCount} gws, n=${s.n})`); console.table(s.accuracy); console.log("MSE gain vs form", s.mseGainVsForm, "minutes", s.minutes, "\nbyPos", JSON.stringify(s.byPos), "\ncal", JSON.stringify(s.calibration)); console.table(s.managers); console.log("gap vs form per GW", s.managerGapVsForm); }
