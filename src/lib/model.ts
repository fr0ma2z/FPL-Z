/**
 * FPL Z fixture model. Pure: no network, clock or randomness.
 * Everything it reads was public before the target deadline, so the app and the backtest share it.
 */
import type { Fixture, Forecast, HistRow, MatchRates, PlayerForecast, Pos, Proj, ProjParts, Rules, SimFix } from "./types";
import { POSITIONS } from "./types";
import PARAMS from "./model-params.json" with { type: "json" };

export interface PriorLine { base: number; slope: number }
export interface Params {
  version: string;
  start: { w: number[]; half: number; prior: number };
  rate: { half: number; kXg: number; kXa: number; kOther: number; goalMix: number };
  team: { half: number; k: number; priorSlope: number; home: number; mu: number; goalMix: number };
  assistPerXa: number;
  p60: { base: number; k: number };
  sub: { base: number; k: number };
  priors: Record<"xg" | "xa" | "saves" | "dc" | "bonus" | "yc", Record<string, PriorLine>>;
}
export const params = PARAMS as unknown as Params;

export interface ModelPlayer { id: number; team: number; pos: Pos; cost: number; status: string; chance: number | null; news: string }
export interface ModelInput {
  players: ModelPlayer[]; history: Map<number, HistRow[]>; fixtures: Fixture[];
  /** Gameweeks to forecast, ascending. History must hold only earlier ones. */
  gws: number[]; deadlines: Record<number, string | null>; rules: Rules;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const logit = (p: number) => Math.log(p / (1 - p));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

export function poissonAtLeast(mean: number, n: number): number {
  let term = Math.exp(-mean), sum = 0;
  for (let k = 0; k < n; k++) { sum += term; term *= mean / (k + 1); }
  return clamp(1 - sum, 0, 1);
}
/** E[floor(X/d)] for Poisson X. */
export function expectedFloor(mean: number, d: number): number {
  let sum = 0;
  for (let n = d; n <= 30; n += d) sum += poissonAtLeast(mean, n);
  return sum;
}
export const prior = (l: PriorLine, cost: number) => Math.max(0, l.base + l.slope * (cost - 50));

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** Reads a return date FPL itself stated ("Expected back 12 Jan", "Suspended until 3 Jan"). Never guesses one. */
export function statedReturn(news: string, near: string | null): Date | null {
  const m = /(?:expected back|until)\s+(\d{1,2})\s+([a-z]{3})/i.exec(news);
  if (!m || !near) return null;
  const month = MONTHS.indexOf(m[2].toLowerCase()); if (month < 0) return null;
  const ref = new Date(near);
  let best: Date | null = null;
  for (const y of [-1, 0, 1]) {
    const d = new Date(Date.UTC(ref.getUTCFullYear() + y, month, Number(m[1])));
    if (!best || Math.abs(+d - +ref) < Math.abs(+best - +ref)) best = d;
  }
  return best;
}

/** Chance the player is available at all. Separate from the chance of starting. */
export function availability(p: ModelPlayer, step: number, deadline: string | null, firstDeadline: string | null): { p: number; note: string | null } {
  if (p.status === "a" && (p.chance == null || p.chance >= 100)) return { p: 1, note: null };
  const back = statedReturn(p.news, firstDeadline);
  if (p.status === "u" || p.status === "n") return { p: 0, note: "Unavailable to FPL managers or on loan" };
  if (p.status === "d" || p.status === "a") {
    const now = p.chance == null ? 0.5 : p.chance / 100;
    return { p: 1 - (1 - now) * 0.5 ** step, note: p.chance == null ? "Doubtful with no published chance: 50% assumed" : `FPL lists a ${p.chance}% chance of playing; assumed to halve in doubt each later gameweek` };
  }
  if (back && deadline && +new Date(deadline) >= +back) return { p: 1, note: "Assumed available from the return date in FPL news" };
  if (step === 0 && p.chance != null) return { p: p.chance / 100, note: null };
  return { p: 0, note: back ? "Out until the date in FPL news" : "Out with no stated return date: counted as missing for the whole horizon" };
}

export interface TeamRatings { att: Map<number, number>; def: Map<number, number>; mu: number }

function teamRatings(input: ModelInput, before: number, P: Params): TeamRatings {
  // Club strength prior: the total price of its 15 dearest players, known before every deadline.
  const squad = new Map<number, number[]>();
  for (const p of input.players) squad.set(p.team, [...(squad.get(p.team) ?? []), p.cost]);
  const value = new Map([...squad].map(([t, c]) => [t, c.sort((a, b) => b - a).slice(0, 15).reduce((a, b) => a + b, 0)]));
  const vals = [...value.values()], mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length) || 1;
  const z = (t: number) => ((value.get(t) ?? mean) - mean) / sd;

  const byId = new Map(input.fixtures.map((f) => [f.id, f]));
  const xg = new Map<string, number>();
  for (const p of input.players) for (const r of input.history.get(p.id) ?? []) {
    if (!r.xg || r.gw >= before) continue;
    const mine = r.fixtures.map((id) => byId.get(id)).filter((f): f is Fixture => !!f && (f.home === p.team || f.away === p.team));
    // Rows from before a mid-season move belong to another club, so they are left out of this club's total.
    for (const f of mine) { const k = `${f.id}:${p.team}`; xg.set(k, (xg.get(k) ?? 0) + r.xg / r.fixtures.length); }
  }
  const games: { h: number; a: number; hg: number; ag: number; w: number }[] = [];
  for (const f of input.fixtures) {
    if (!f.finished || f.gw == null || f.gw >= before || f.hs == null || f.as == null) continue;
    const mix = P.team.goalMix, w = 0.5 ** ((before - f.gw) / P.team.half);
    const hx = xg.get(`${f.id}:${f.home}`) ?? f.hs, ax = xg.get(`${f.id}:${f.away}`) ?? f.as;
    games.push({ h: f.home, a: f.away, hg: mix * f.hs + (1 - mix) * hx, ag: mix * f.as + (1 - mix) * ax, w });
  }
  let num = P.team.mu * 40, den = 40;
  for (const g of games) { num += (g.hg + g.ag) / 2; den += 1; }
  const mu = num / den;
  const ids = [...squad.keys()];
  const pAtt = new Map(ids.map((t) => [t, Math.exp(P.team.priorSlope * z(t))])), pDef = new Map(ids.map((t) => [t, Math.exp(-P.team.priorSlope * z(t))]));
  let att = new Map(pAtt), def = new Map(pDef);
  for (let it = 0; it < 6; it++) {
    const an = new Map(ids.map((t) => [t, P.team.k * pAtt.get(t)!])), ad = new Map(ids.map((t) => [t, P.team.k]));
    const dn = new Map(ids.map((t) => [t, P.team.k * pDef.get(t)!])), dd = new Map(ids.map((t) => [t, P.team.k]));
    const add = (m: Map<number, number>, k: number, v: number) => m.set(k, (m.get(k) ?? 0) + v);
    for (const g of games) {
      if (!att.has(g.h) || !att.has(g.a)) continue;
      const hb = mu * P.team.home, ab = mu / P.team.home;
      add(an, g.h, g.w * g.hg); add(ad, g.h, g.w * hb * def.get(g.a)!);
      add(an, g.a, g.w * g.ag); add(ad, g.a, g.w * ab * def.get(g.h)!);
      add(dn, g.a, g.w * g.hg); add(dd, g.a, g.w * hb * att.get(g.h)!);
      add(dn, g.h, g.w * g.ag); add(dd, g.h, g.w * ab * att.get(g.a)!);
    }
    att = new Map(ids.map((t) => [t, an.get(t)! / ad.get(t)!])); def = new Map(ids.map((t) => [t, dn.get(t)! / dd.get(t)!]));
  }
  return { att, def, mu };
}

export interface StartFeatures { x: number[] }
/** Features for "starts the next league match if available", from earlier league gameweeks only. */
export function startFeatures(rows: HistRow[], cost: number, pos: Pos, P: Params): number[] {
  const rec = rows.filter((r) => r.fixtures.length > 0).sort((a, b) => b.gw - a.gw);
  const share = (r: HistRow) => clamp(r.starts / r.fixtures.length, 0, 1);
  const p0 = clamp(0.35 + 0.012 * (cost - 45), 0.1, 0.9);
  const ew = (half: number) => { let n = P.start.prior * p0, d = P.start.prior; rec.forEach((r, i) => { const w = 0.5 ** (i / half); n += w * share(r); d += w; }); return clamp(n / d, 0.02, 0.98); };
  const last = rec[0] ? share(rec[0]) : p0;
  const prev = rec[1] ? share(rec[1]) : p0;
  const mins = rec[0] ? clamp(rec[0].min / rec[0].fixtures.length / 90, 0, 1) : p0;
  return [1, logit(ew(P.start.half)), logit(ew(10)), last, prev, mins, (cost - 50) / 10, pos === 1 ? 1 : 0];
}

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * (b[i] ?? 0), 0);

export interface PlayerRates { pStart: number; p60: number; pSub: number; subMin: number; startMin: number; xg: number; xa: number; saves: number; dc: number; bonus: number; yc: number }

export function playerRates(p: ModelPlayer, all: HistRow[], P: Params, target: number): PlayerRates {
  const rows = all.filter((r) => r.gw < target);
  const pStart = clamp(sigmoid(dot(startFeatures(rows, p.cost, p.pos, P), P.start.w)), 0.005, 0.985);
  const w = (r: HistRow) => 0.5 ** ((target - r.gw) / P.rate.half);
  let mins = 0, s = 0, long = 0, bench = 0, came = 0, subMins = 0, startMins = 0;
  const sum = { xg: 0, xa: 0, saves: 0, dc: 0, bonus: 0, yc: 0 };
  for (const r of rows) {
    const k = w(r), n = Math.max(1, r.fixtures.length);
    if (r.fixtures.length === 0) continue;
    if (r.starts > 0) { const per = r.min / n; s += k; long += k * (per >= 60 ? 1 : 0); startMins += k * Math.min(90, per); }
    else { bench += k; if (r.min > 0) { came += k; subMins += k * r.min; } }
    mins += k * r.min / 90;
    sum.xg += k * (P.rate.goalMix * r.g + (1 - P.rate.goalMix) * r.xg); sum.xa += k * r.xa;
    sum.saves += k * r.saves; sum.dc += k * r.dc; sum.bonus += k * r.bonus; sum.yc += k * r.yc;
  }
  const rate = (key: keyof typeof sum, K: number) => (prior(P.priors[key][p.pos], p.cost) * K + sum[key]) / (K + mins);
  return {
    pStart, p60: (P.p60.base * P.p60.k + long) / (P.p60.k + s), pSub: (P.sub.base * P.sub.k + came) / (P.sub.k + bench),
    subMin: (22 * 2 + subMins) / (2 + came), startMin: (81 * 2 + startMins) / (2 + s),
    xg: rate("xg", P.rate.kXg), xa: rate("xa", P.rate.kXa), saves: rate("saves", P.rate.kOther), dc: rate("dc", P.rate.kOther),
    bonus: rate("bonus", P.rate.kOther * 1.5), yc: rate("yc", P.rate.kOther),
  };
}

export function forecast(input: ModelInput, P: Params = params): Forecast {
  const first = input.gws[0], S = input.rules.scoring;
  const T = teamRatings(input, first, P);
  const matches: Record<number, MatchRates> = {};
  const byClub = new Map<string, { m: MatchRates; home: boolean }[]>();
  for (const f of input.fixtures) {
    if (f.gw == null || !input.gws.includes(f.gw)) continue;
    const m: MatchRates = { id: f.id, gw: f.gw, home: f.home, away: f.away,
      lh: T.mu * P.team.home * (T.att.get(f.home) ?? 1) * (T.def.get(f.away) ?? 1),
      la: T.mu / P.team.home * (T.att.get(f.away) ?? 1) * (T.def.get(f.home) ?? 1) };
    matches[f.id] = m;
    for (const [t, home] of [[f.home, true], [f.away, false]] as const) { const k = `${f.gw}:${t}`; byClub.set(k, [...(byClub.get(k) ?? []), { m, home }]); }
  }
  const players: Record<number, PlayerForecast> = {};
  const firstDeadline = input.deadlines[first] ?? null;
  for (const p of input.players) {
    const r = playerRates(p, input.history.get(p.id) ?? [], P, first);
    const out: PlayerForecast = { gws: {}, sim: {}, assumptions: [] };
    input.gws.forEach((gw, step) => {
      const av = availability(p, step, input.deadlines[gw] ?? null, firstDeadline);
      if (av.note && !out.assumptions.includes(av.note)) out.assumptions.push(av.note);
      const parts: ProjParts = { app: 0, goals: 0, assists: 0, cs: 0, gc: 0, saves: 0, dc: 0, bonus: 0, cards: 0 };
      const sims: SimFix[] = []; let xMin = 0;
      const games = byClub.get(`${gw}:${p.team}`) ?? [];
      const ps = av.p * r.pStart, sub = av.p * (1 - r.pStart) * r.pSub, p60 = ps * r.p60, play = ps + sub;
      for (const { m, home } of games) {
        const own = home ? m.lh : m.la, opp = home ? m.la : m.lh;
        const base = T.mu * (T.att.get(p.team) ?? 1), up = own / base;
        const mins = ps * r.startMin + sub * r.subMin, n = mins / 90, startN = r.startMin / 90;
        const goals = r.xg * up * n, assists = r.xa * P.assistPerXa * up * n;
        const saveRate = r.saves * opp / T.mu;
        // Defensive contributions vary more than a Poisson count; widening the mean both ways keeps the tail honest.
        const dcProb = S.dc[p.pos] ? [0.7, 1, 1.3].reduce((a, q) => a + poissonAtLeast(r.dc * startN * q, S.dcNeed[p.pos]) / 3, 0) : 0;
        xMin += mins;
        parts.app += p60 * S.long + (play - p60) * S.short;
        parts.goals += goals * S.goal[p.pos]; parts.assists += assists * S.assist;
        parts.cs += p60 * Math.exp(-opp) * S.cs[p.pos];
        parts.gc += S.concede[p.pos] ? S.concede[p.pos] * ps * expectedFloor(opp * startN, 2) : 0;
        parts.saves += p.pos === 1 ? ps * expectedFloor(saveRate * startN, S.savesPer) : 0;
        parts.dc += ps * dcProb * S.dc[p.pos];
        const bonus = r.bonus * n * (0.5 + 0.5 * up);
        parts.bonus += bonus; parts.cards += r.yc * n * S.yellow;
        sims.push({ fixture: m.id, pStart: ps, p60s: r.p60, pSub: ps < 1 ? sub / (1 - ps) : 0, goalShare: play ? goals / play / own : 0, assistShare: play ? assists / play / own : 0, saveRate: saveRate * startN, dcProb, bonus: play ? bonus / play : 0, yellow: play ? r.yc * n / play : 0 });
      }
      const xp = Object.values(parts).reduce((a, b) => a + b, 0);
      const proj: Proj = { gw, fixtures: games.length, xp, avail: av.p, pStart: games.length ? ps : 0, p60: games.length ? p60 : 0, pPlay: games.length ? play : 0, xMin, parts };
      out.gws[gw] = proj; out.sim[gw] = sims;
    });
    players[p.id] = out;
  }
  return { version: P.version, gws: input.gws, players, matches, trainedOnGws: new Set(input.fixtures.filter((f) => f.finished && f.gw != null && f.gw < first).map((f) => f.gw)).size };
}
export { POSITIONS, logit, sigmoid, clamp };
