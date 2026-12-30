/**
 * Writes one row per player and gameweek with the model's forecast, made only from earlier gameweeks, plus how spread out it says points should be.
 * Run: PARAMS=<file> npx tsx scripts/proof/export.ts <season> <output csv>
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA, inputAt, season } from "../archive";
import { parseCsv } from "../../src/lib/csv";
import { forecast, params, playerRates, type ModelPlayer, type Params } from "../../src/lib/model";
import { simulateGw } from "../../src/lib/simulate";
import type { Player } from "../../src/lib/types";

const [name, file] = process.argv.slice(2), P = process.env.PARAMS ? (JSON.parse(readFileSync(process.env.PARAMS, "utf8")) as Params) : params, SIMS = Number(process.env.SIMS ?? 1000);
const s = await season(name), H = 5;
const preFile = join(DATA, name, "pre.csv"), flags = new Map<string, Record<string, string>>();
if (existsSync(preFile)) for (const r of parseCsv(readFileSync(preFile, "utf8"))) flags.set(`${Number(r.gw)}:${r.id}`, r);
const kick = (gw: number) => s.fixtures.filter((f) => f.gw === gw && f.kickoff).map((f) => f.kickoff!).sort()[0] ?? null;
const cols = ["season", "gw", "id", "pos", "team", "cost", "pts", "min", "starts", "games", "home", "opp", "tin", "recent", "xp", "xpInj", "xp5", "xpInj5", "pts5", "pStart", "p60", "xMin", "avail", "status", "chance", "ep", "own", "against", "app", "goals", "assists", "cs", "gc", "saves", "dc", "bonus", "cards", "rxg", "rxa", "rdc", "rbonus", "rsaves", "startMin", "f3", "f5", "last1", "min1", "min3", "simMean", "simVar", "simMae", "sim10", "sim90", "sim6", "simTen"];
const lines = [cols.join(",")], matches: string[] = ["season,gw,fixture,home,away,lh,la,hs,as,kickoff"];
for (const gw of s.gws.filter((g) => g >= 4)) {
  const input = inputAt(s, gw, H), f = forecast(input, P);
  const flagged = { ...input, deadlines: Object.fromEntries(input.gws.map((g) => [g, kick(g)])), players: input.players.map((p): ModelPlayer => { const x = flags.get(`${gw}:${p.id}`); if (!x || !x.status) return p; const c = x.chance === "" ? null : Number(x.chance); return { ...p, status: x.status, chance: x.status === "a" && !c ? null : c, news: x.news ?? "" }; }) };
  const g = forecast(flagged, P), sim = simulateGw(g, flagged.players as unknown as Player[], gw, s.rules, SIMS, 7);
  for (const m of Object.values(f.matches)) if (m.gw === gw) { const x = s.fixtures.find((q) => q.id === m.id)!; matches.push([name, gw, m.id, m.home, m.away, m.lh, m.la, x.hs, x.as, x.kickoff].join(",")); }
  for (const p of s.at.get(gw)!.values()) {
    const all = s.history.get(p.id)!, past = all.filter((r) => r.gw < gw), q = f.players[p.id].gws[gw], k = g.players[p.id].gws[gw], r = playerRates(p, past, P, gw), games = all.find((x) => x.gw === gw)!.fixtures.length;
    const sum = (n: number, key: "pts" | "min") => past.filter((x) => x.gw >= gw - n).reduce((a, x) => a + x[key], 0), fix = s.fixtures.find((x) => x.gw === gw && (x.home === p.team || x.away === p.team))!, m = f.matches[fix.id], home = fix.home === p.team;
    const o = sim.get(p.id)!.map((x) => x.pts), mean = o.reduce((a, b) => a + b, 0) / o.length, x = flags.get(`${gw}:${p.id}`);
    const tot = (z: typeof f) => input.gws.reduce((a, t) => a + (z.players[p.id].gws[t]?.xp ?? 0), 0);
    const row: Record<string, unknown> = { season: name, gw, id: p.id, pos: p.pos, team: p.team, cost: p.cost, pts: p.pts, min: p.min, starts: p.starts, games, home: +home, opp: home ? fix.away : fix.home, tin: p.transfersIn, recent: +past.some((y) => y.gw >= gw - 4 && y.min > 0), xp: q.xp, xpInj: k.xp, xp5: tot(f), xpInj5: tot(g), pts5: input.gws.length === H ? all.filter((y) => y.gw >= gw && y.gw < gw + H).reduce((a, y) => a + y.pts, 0) : "", pStart: q.pStart, p60: q.p60, xMin: q.xMin, avail: k.avail, status: x?.status ?? "", chance: x?.chance ?? "", ep: x?.ep ?? "", own: home ? m.lh : m.la, against: home ? m.la : m.lh, ...q.parts, rxg: r.xg, rxa: r.xa, rdc: r.dc, rbonus: r.bonus, rsaves: r.saves, startMin: r.startMin, f3: sum(3, "pts"), f5: sum(5, "pts"), last1: sum(1, "pts"), min1: sum(1, "min"), min3: sum(3, "min"), simMean: mean, simVar: o.reduce((a, b) => a + (b - mean) ** 2, 0) / o.length, simMae: o.reduce((a, b) => a + Math.abs(b - mean), 0) / o.length, sim10: [...o].sort((a, b) => a - b)[Math.floor(o.length * 0.1)], sim90: [...o].sort((a, b) => a - b)[Math.floor(o.length * 0.9)], sim6: o.filter((v) => v >= 6).length / o.length, simTen: o.filter((v) => v >= 10).length / o.length };
    lines.push(cols.map((c) => { const v = row[c]; return typeof v === "number" ? Math.round(v * 1e4) / 1e4 : (v ?? ""); }).join(","));
  }
}
writeFileSync(file, lines.join("\n") + "\n"); writeFileSync(file.replace(".csv", "_matches.csv"), matches.join("\n") + "\n");
console.log(name, P.version, lines.length - 1);
