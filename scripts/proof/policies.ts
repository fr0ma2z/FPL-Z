/** Plays past gameweeks with simple transfer rules, one free transfer a week. Only the transfer rule differs: every rule gets the same line-up picker. Run: npx tsx scripts/proof/policies.ts <season> [squads] */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA } from "../archive";
import { parseCsv } from "../../src/lib/csv";
import { bestXi, realisedPoints } from "../../src/lib/lineup";
import { DEFAULT_RULES as R } from "../../src/lib/rules";
import { rng } from "../../src/lib/simulate";
import type { Pos } from "../../src/lib/types";
interface P { id: number; gw: number; pos: Pos; team: number; cost: number; pts: number; min: number; games: number; starts: number; xp: number; x5: number; ep: number; f3: number; tin: number; noFlag: number }
const [name, count = "150"] = process.argv.slice(2), num = (x: string) => (x === "" ? 0 : Number(x));
const tin = new Map(parseCsv(readFileSync(join(DATA, name, "pre.csv"), "utf8")).map((r) => [`${Number(r.gw)}:${r.id}`, num(r.tin)]));
const at = new Map<number, Map<number, P>>();
for (const r of parseCsv(readFileSync(join(DATA, "proof", `${name}.csv`), "utf8"))) { const gw = num(r.gw), m = at.get(gw) ?? new Map<number, P>(); at.set(gw, m); m.set(num(r.id), { id: num(r.id), gw, pos: num(r.pos) as Pos, team: num(r.team), cost: num(r.cost), pts: num(r.pts), min: num(r.min), games: num(r.games), starts: num(r.min3) >= 180 ? 3 : 0, xp: num(r.xpInj), x5: num(r.xpInj5), ep: num(r.ep), f3: num(r.f3), tin: tin.get(`${gw}:${r.id}`) ?? 0, noFlag: num(r.xp) }); }
const gws = [...at.keys()].sort((a, b) => a - b);
const score: Record<string, ((p: P) => number) | null> = { "never transfer": null, "random regular": null, "most-bought player": (p) => p.tin, "recent form (3 gameweeks)": (p) => p.f3 / 3, "FPL's own estimate": (p) => p.ep, "FPL Z, next gameweek": (p) => p.xp, "FPL Z, next 5 gameweeks": (p) => p.x5 / 5, "FPL Z among 20 most bought": (p) => p.x5 / 5 };
const names = Object.keys(score), N = Number(count), rand = rng(77);
function squad(): number[] {
  const pool = [...at.get(gws[0])!.values()].filter((p) => p.starts > 0);
  for (;;) { const s: P[] = []; for (const pos of [1, 2, 3, 4] as Pos[]) { const c = pool.filter((p) => p.pos === pos); while (s.filter((p) => p.pos === pos).length < R.squad[pos].select) { const p = c[Math.floor(rand() * c.length)]; if (!s.includes(p) && s.filter((q) => q.team === p.team).length < 3) s.push(p); } } const v = s.reduce((a, p) => a + p.cost, 0); if (v <= 1000 && v >= 900) return s.map((p) => p.id); }
}
function play(start: number[], rule: string, seed: number): number[] {
  const r = rng(seed); let ids = [...start], bank = 1000 - ids.reduce((a, i) => a + at.get(gws[0])!.get(i)!.cost, 0); const paid = new Map(ids.map((i) => [i, at.get(gws[0])!.get(i)!.cost])), out: number[] = []; const seen = new Map(ids.map((i) => [i, at.get(gws[0])!.get(i)!]));
  for (const gw of gws) {
    const now = at.get(gw)!, info = (i: number): P => { const p = now.get(i); if (p) { seen.set(i, p); return p; } return { ...seen.get(i)!, xp: 0, x5: 0, ep: 0, f3: 0, tin: 0, pts: 0, min: 0 }; };
    const sell = (i: number) => { const c = info(i).cost, b = paid.get(i)!; return c > b ? b + Math.floor((c - b) / 2) : c; };
    if (rule !== "never transfer") {
      const f = score[rule], own = rule === "most-bought player" || rule === "random regular"; let best: { o: number; c: P; gain: number } | null = null;
      let cand = [...now.values()].filter((p) => !ids.includes(p.id) && p.games > 0);
      if (rule === "random regular") { cand = cand.filter((p) => p.starts > 0 && p.xp > 1); cand = [cand[Math.floor(r() * cand.length)]]; } else if (rule.endsWith("most bought")) cand = cand.sort((a, b) => b.tin - a.tin).slice(0, 20); else cand = cand.sort((a, b) => f!(b) - f!(a)).slice(0, own ? 20 : 40);
      const value = (p: P) => (own ? p.x5 / 5 : f!(p)), base = own ? 0 : bestXi(ids.map((i) => ({ id: i, pos: info(i).pos, xp: value(info(i)) })), R).score;
      for (const c of cand) {
        for (const o of ids) { const q = info(o); if (q.pos !== c.pos || c.cost > sell(o) + bank || ids.filter((i) => i !== o && info(i).team === c.team).length >= 3) continue;
          const gain = own ? 100 - value(q) : bestXi(ids.map((i) => (i === o ? { id: c.id, pos: c.pos, xp: value(c) } : { id: i, pos: info(i).pos, xp: value(info(i)) })), R).score - base; if (!best || gain > best.gain) best = { o, c, gain }; }
        if (own && best) break;
      }
      if (best && best.gain > 0.2) { bank += sell(best.o) - best.c.cost; paid.delete(best.o); paid.set(best.c.id, best.c.cost); seen.set(best.c.id, best.c); ids = ids.map((i) => (i === best!.o ? best!.c.id : i)); }
    }
    out.push(realisedPoints(bestXi(ids.map((i) => ({ id: i, pos: info(i).pos, xp: info(i).xp })), R), (i) => ({ pts: info(i).pts, min: info(i).min }), R));
  }
  return out;
}
const squads = Array.from({ length: N }, squad), res = names.map((n) => squads.map((q, k) => play(q, n, 1000 + k)));
const week = res.map((a) => gws.map((_, g) => a.reduce((s, x) => s + x[g], 0) / N)), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length, z = names.indexOf("FPL Z, next 5 gameweeks");
console.log(`\n### ${name} GW${gws[0]}-${gws.at(-1)}, ${N} random starting squads`);
names.forEach((n, i) => { const d = week[z].map((x, g) => x - week[i][g]), m = mean(d), se = Math.sqrt(mean(d.map((x) => (x - m) ** 2)) / (d.length - 1)); console.log(`${n.padEnd(28)} ${mean(week[i]).toFixed(1)} points a gameweek | FPL Z (5) ahead by ${m.toFixed(1)} ± ${(1.96 * se).toFixed(1)}, better in ${d.filter((x) => x > 0).length}/${d.length} weeks`); });
writeFileSync(join(DATA, "proof", `policies_${name}.json`), JSON.stringify({ gws, names, week }));
