import { bestXi, type Lineup, type Pick } from "./lineup";
import { hitCost, nextFree } from "./rules";
import { POSITIONS, type ChipName, type ChipWindow, type Player, type Rules, type Snapshot } from "./types";

export type Source = "fplz" | "fpl";
export interface Owned { id: number; /** Confirmed selling price, tenths. */ sell: number }
/** `boost` is a Bench Boost week, when the bench scores too. */
export interface Picked { gw: number; captainX: number; lineup: Lineup; boost?: boolean }
/** Where the team stands in the whole game, as FPL last worked it out. */
export interface Season { gw: number; points: number; rank: number | null }
export interface Transfer { out: number; in: number; gw: number; time: string; /** Set when the person added it by hand: how things stood before, for undo. */ was?: Before }
export interface Before { squad: Owned[]; bank: number; free: number; made: number; locks: number[]; recent?: Transfer[]; set?: Manager["set"] }
export interface Manager {
  squad: Owned[]; bank: number; free: number;
  /** Transfers already confirmed this gameweek. Points already spent on them never count against a new move. */
  made: number; chips: ChipName[]; confirmed: boolean; origin: string; locks: number[]; excludes: number[]; watch: number[];
  /** Public team this squad came from, and the gameweek its picks were published for. */
  entry?: number; gw?: number;
  /** The team FPL published for the last deadline, shown exactly as picked. */
  picked?: Picked;
  /** This season's public transfers, newest first. */
  recent?: Transfer[];
  /** The team the person says they have now set in FPL for a coming gameweek. FPL keeps it private until the deadline. */
  set?: { gw: number; lineup: Lineup; /** The decision saved with it. */ log?: string; before?: Before };
  season?: Season;
}
export type Points = (id: number, gw: number) => number | null;

export function pointsFrom(s: Snapshot, source: Source): Points {
  const by = new Map(s.players.map((p) => [p.id, p]));
  // FPL publishes one gameweek only, so later weeks stay unscored instead of repeating it.
  return source === "fpl" ? (id, gw) => (gw === s.nextGw ? by.get(id)?.epNext ?? null : null) : (id, gw) => s.forecast.players[id]?.gws[gw]?.xp ?? null;
}

export function checkSquad(ids: number[], players: Map<number, Player>, rules: Rules): string[] {
  const out: string[] = [], list = ids.map((i) => players.get(i));
  if (new Set(ids).size !== ids.length) out.push("The same player is listed twice.");
  if (list.some((p) => !p)) out.push("A player is no longer in the FPL list.");
  const ok = list.filter((p): p is Player => !!p), names = { 1: "goalkeepers", 2: "defenders", 3: "midfielders", 4: "forwards" };
  for (const pos of POSITIONS) { const n = ok.filter((p) => p.pos === pos).length; if (n !== rules.squad[pos].select) out.push(`${n} of ${rules.squad[pos].select} ${names[pos]}.`); }
  const clubs = new Map<number, number>(); for (const p of ok) clubs.set(p.team, (clubs.get(p.team) ?? 0) + 1);
  if ([...clubs.values()].some((n) => n > rules.clubLimit)) out.push(`More than ${rules.clubLimit} players from one club.`);
  return out;
}
export function checkManager(m: Manager, players: Map<number, Player>, rules: Rules): string[] {
  const out = checkSquad(m.squad.map((o) => o.id), players, rules);
  if (!Number.isInteger(m.bank) || m.bank < 0) out.push("Enter the money in the bank, £0.0m or more.");
  if (!Number.isInteger(m.free) || m.free < 0 || m.free > rules.maxFree) out.push(`Free transfers must be 0 to ${rules.maxFree}.`);
  if (!Number.isInteger(m.made) || m.made < 0) out.push("Transfers already made must be 0 or more.");
  for (const o of m.squad) { const p = players.get(o.id); if (p && (!Number.isInteger(o.sell) || o.sell < 1 || o.sell > p.cost)) out.push(`Check the selling price for ${p.name}. It cannot be above £${(p.cost / 10).toFixed(1)}m.`); }
  return out;
}

export interface Plan { lineups: Record<number, Lineup>; points: number }
export function planPoints(ids: number[], gws: number[], pts: Points, players: Map<number, Player>, rules: Rules): Plan | null {
  const lineups: Record<number, Lineup> = {}; let points = 0;
  for (const gw of gws) {
    const picks: Pick[] = [];
    for (const id of ids) { const xp = pts(id, gw); if (xp == null) return null; picks.push({ id, pos: players.get(id)!.pos, xp }); }
    lineups[gw] = bestXi(picks, rules); points += lineups[gw].score;
  }
  return { lineups, points };
}

export interface Move { out: number; in: number }
export interface Option {
  move: Move; gross: number; hit: number; net: number; bank: number; lineup: Lineup;
  /** The starter who loses a place. Null when the outgoing player was the one who started. */
  displaced: number | null; startsNow: boolean; captainChange: { from: number; to: number } | null;
}
/** A transfer counts as fresh for the two gameweeks after the one it was made for. */
export const FRESH_GWS = 2;
/** Suggestions never sell a player just bought, unless FPL now flags them, and never buy back one just sold. */
export function fresh(s: Snapshot, m: Manager, gw: number): { bought: Set<number>; sold: Set<number> } {
  const t = (m.recent ?? []).filter((x) => gw - x.gw <= FRESH_GWS), by = new Map(s.players.map((p) => [p.id, p]));
  return { bought: new Set(t.map((x) => x.in).filter((i) => { const p = by.get(i); return !!p && buyable(p); })), sold: new Set(t.map((x) => x.out)) };
}
export const buyable = (p: Player) => p.eligible && p.status === "a" && (p.chance == null || p.chance >= 100);

/** Every legal single transfer, exhaustively, against holding. */
export function singles(s: Snapshot, m: Manager, source: Source, gws: number[], opts: { includeDoubtful?: boolean; includeFresh?: boolean; /** Swaps to look at. All of them when left out. */ only?: (out: number, into: number) => boolean } = {}): { hold: Plan; options: Option[]; unscored: number[] } {
  const players = new Map(s.players.map((p) => [p.id, p])), errors = checkManager(m, players, s.rules);
  if (errors.length) throw new Error(errors[0]);
  const pts = pointsFrom(s, source), ids = m.squad.map((o) => o.id);
  const unscored = ids.filter((i) => gws.some((g) => pts(i, g) == null));
  const hold = planPoints(ids, gws, pts, players, s.rules);
  if (!hold) throw new Error(`No ${source === "fpl" ? "FPL" : "FPL Z"} estimate for ${unscored.map((i) => players.get(i)!.name).join(", ")}. The squad cannot be scored.`);
  const hit = hitCost(m.free, 1, s.rules.hit), first = gws[0], options: Option[] = [], before = hold.lineups[first], f = opts.includeFresh ? null : fresh(s, m, first);
  if (s.rules.transferCap != null && m.made >= s.rules.transferCap) return { hold, options, unscored };
  const counts = new Map<number, number>(); for (const i of ids) { const t = players.get(i)!.team; counts.set(t, (counts.get(t) ?? 0) + 1); }
  for (const o of m.squad) {
    if (m.locks.includes(o.id) || f?.bought.has(o.id)) continue; const po = players.get(o.id)!;
    for (const p of s.players) {
      if (p.pos !== po.pos || ids.includes(p.id) || m.excludes.includes(p.id) || f?.sold.has(p.id) || p.cost > o.sell + m.bank || opts.only?.(o.id, p.id) === false) continue;
      if (!(opts.includeDoubtful ? p.eligible : buyable(p))) continue;
      if ((counts.get(p.team) ?? 0) - (po.team === p.team ? 1 : 0) >= s.rules.clubLimit) continue;
      const next = planPoints(ids.map((i) => (i === o.id ? p.id : i)), gws, pts, players, s.rules); if (!next) continue;
      const after = next.lineups[first], gross = next.points - hold.points;
      const lost = before.xi.filter((i) => i !== o.id && !after.xi.includes(i));
      options.push({ move: { out: o.id, in: p.id }, gross, hit, net: gross - hit, bank: o.sell + m.bank - p.cost, lineup: after, startsNow: after.xi.includes(p.id), displaced: lost[0] ?? null, captainChange: before.captain === after.captain ? null : { from: before.captain, to: after.captain } });
    }
  }
  options.sort((a, b) => b.net - a.net || b.bank - a.bank || a.move.in - b.move.in || a.move.out - b.move.out);
  return { hold, options, unscored };
}

/** Cheap ranking pool: strongest and best-value candidates by position over the horizon. */
function pool(s: Snapshot, gws: number[], pts: Points, m: Manager, each: number): Player[] {
  const sum = new Map(s.players.map((p) => [p.id, gws.reduce((a, g) => a + (pts(p.id, g) ?? 0), 0)]));
  const out = new Set<Player>();
  for (const pos of POSITIONS) {
    const c = s.players.filter((p) => p.pos === pos && buyable(p) && !m.excludes.includes(p.id));
    for (const p of [...c].sort((a, b) => sum.get(b.id)! - sum.get(a.id)!).slice(0, each)) out.add(p);
    for (const p of [...c].sort((a, b) => sum.get(b.id)! / b.cost - sum.get(a.id)! / a.cost).slice(0, Math.ceil(each / 2))) out.add(p);
    for (const p of [...c].sort((a, b) => a.cost - b.cost || sum.get(b.id)! - sum.get(a.id)!).slice(0, 2)) out.add(p);
  }
  return [...out];
}

export interface Week { gw: number; moves: Move[]; hit: number; free: number; freeAfter: number; bank: number; lineup: Lineup; points: number }
export interface MultiPlan { weeks: Week[]; points: number; hits: number; net: number }
interface Node { squad: Owned[]; bank: number; free: number; weeks: Week[]; done: number; hits: number; made: number; value: number }

/** Each transfer has to add at least this much over the plan, so the planner does not spend free transfers on noise. */
export const MOVE_WORTH = 1;
/**
 * Multi-gameweek plan by beam search. Approximate: it keeps the best `beam` squads each week and tries up to two moves.
 * Prices stay at today's level and leftover free transfers carry no value.
 */
export function multiPlan(s: Snapshot, m: Manager, gws: number[], opts: { beam?: number; each?: number; branch?: number; first?: Move[] } = {}): { hold: MultiPlan; best: MultiPlan; searched: number } {
  const cfg = { beam: 10, each: 14, branch: 10, ...opts }, players = new Map(s.players.map((p) => [p.id, p])), pts = pointsFrom(s, "fplz"), cand = pool(s, gws, pts, m, cfg.each);
  let searched = 0; const cache = new Map<string, Lineup>();
  const line = (ids: number[], gw: number) => { const k = `${gw}|${[...ids].sort((a, b) => a - b).join()}`; let l = cache.get(k); if (!l) { l = bestXi(ids.map((id) => ({ id, pos: players.get(id)!.pos, xp: pts(id, gw) ?? 0 })), s.rules); cache.set(k, l); searched++; } return l; };
  const ahead = (sq: Owned[], from: number) => gws.slice(from).reduce((a, g) => a + line(sq.map((o) => o.id), g).score, 0);
  const swaps = (sq: Owned[], bank: number, from: number) => {
    const res: { squad: Owned[]; bank: number; move: Move; v: number }[] = [], ids = new Set(sq.map((o) => o.id)), f = fresh(s, m, gws[from]);
    for (const o of sq) { if (m.locks.includes(o.id) || f.bought.has(o.id)) continue; const po = players.get(o.id)!;
      for (const p of cand) { if (p.pos !== po.pos || ids.has(p.id) || f.sold.has(p.id) || p.cost > o.sell + bank) continue;
        if (sq.filter((q) => q.id !== o.id && players.get(q.id)!.team === p.team).length >= s.rules.clubLimit) continue;
        const gain = gws.slice(from).reduce((a, g) => a + (pts(p.id, g) ?? 0) - (pts(o.id, g) ?? 0), 0); if (gain <= 0) continue;
        res.push({ squad: sq.map((q) => (q.id === o.id ? { id: p.id, sell: p.cost } : q)), bank: bank + o.sell - p.cost, move: { out: o.id, in: p.id }, v: gain }); } }
    return res.sort((a, b) => b.v - a.v).slice(0, cfg.branch * 3).map((r) => ({ ...r, v: ahead(r.squad, from) })).sort((a, b) => b.v - a.v).slice(0, cfg.branch);
  };
  const step = (n: Node, i: number, sq: Owned[], bank: number, moves: Move[]): Node => {
    const hit = hitCost(n.free, moves.length, s.rules.hit), l = line(sq.map((o) => o.id), gws[i]), freeAfter = nextFree(n.free, moves.length, s.rules.maxFree);
    const done = n.done + l.score, hits = n.hits + hit, made = n.made + moves.length;
    return { squad: sq, bank, free: freeAfter, done, hits, made, value: done - hits - MOVE_WORTH * made + ahead(sq, i + 1), weeks: [...n.weeks, { gw: gws[i], moves, hit, free: n.free, freeAfter, bank, lineup: l, points: l.score }] };
  };
  const root: Node = { squad: m.squad, bank: m.bank, free: m.free, weeks: [], done: 0, hits: 0, made: 0, value: 0 };
  let hold = root, beam = [root];
  gws.forEach((_, i) => {
    hold = step(hold, i, hold.squad, hold.bank, []);
    const next: Node[] = [];
    // The first gameweek can be settled already, so the plan never contradicts the advice.
    if (i === 0 && opts.first) { let sq = m.squad, bank = m.bank; for (const x of opts.first) { const o = sq.find((q) => q.id === x.out)!, p = players.get(x.in)!; bank += o.sell - p.cost; sq = sq.map((q) => (q.id === x.out ? { id: p.id, sell: p.cost } : q)); } next.push(step(root, 0, sq, bank, opts.first)); }
    else for (const n of beam) {
      next.push(step(n, i, n.squad, n.bank, []));
      for (const a of swaps(n.squad, n.bank, i)) { next.push(step(n, i, a.squad, a.bank, [a.move]));
        for (const b of swaps(a.squad, a.bank, i).slice(0, 4)) if (b.move.out !== a.move.in) next.push(step(n, i, b.squad, b.bank, [a.move, b.move])); }
    }
    // Rolled transfers look worthless until spent, so each count of free transfers keeps its own places.
    const seen = new Map<string, Node>(); for (const n of next) { const k = `${n.free}|${n.squad.map((o) => o.id).sort((a, b) => a - b).join()}`; const old = seen.get(k); if (!old || n.value > old.value) seen.set(k, n); }
    const sorted = [...seen.values()].sort((a, b) => b.value - a.value), per = new Map<number, number>();
    beam = sorted.filter((n, r) => { const c = per.get(n.free) ?? 0; per.set(n.free, c + 1); return r < cfg.beam || c < 3; });
  });
  const pack = (n: Node): MultiPlan => ({ weeks: n.weeks, points: n.done, hits: n.hits, net: n.done - n.hits });
  const best = beam.reduce((a, b) => (b.value > a.value + 1e-9 ? b : a), opts.first?.length ? beam[0] : hold);
  return { hold: pack(hold), best: pack(best), searched };
}

/** Approximate best 15 for a Wildcard or Free Hit: hill-climb from the current squad with single then paired swaps. */
export function rebuild(s: Snapshot, m: Manager, gws: number[]): { ids: number[]; bank: number; points: number } {
  const players = new Map(s.players.map((p) => [p.id, p])), pts = pointsFrom(s, "fplz"), cand = pool(s, gws, pts, m, 12);
  const sellOf = new Map(m.squad.map((o) => [o.id, o.sell])), price = (id: number) => sellOf.get(id) ?? players.get(id)!.cost;
  const score = (ids: number[]) => gws.reduce((a, g) => a + bestXi(ids.map((id) => ({ id, pos: players.get(id)!.pos, xp: pts(id, g) ?? 0 })), s.rules).score, 0);
  let ids = m.squad.map((o) => o.id), bank = m.bank, cur = score(ids);
  const ok = (x: number[]) => { const c = new Map<number, number>(); for (const i of x) { const t = players.get(i)!.team; const n = (c.get(t) ?? 0) + 1; if (n > s.rules.clubLimit) return false; c.set(t, n); } return true; };
  const tot = new Map(s.players.map((p) => [p.id, gws.reduce((a, g) => a + (pts(p.id, g) ?? 0), 0)]));
  for (let round = 0; round < 60; round++) {
    type C = { out: number; in: number; d: number; g: number }; const all: C[] = [];
    for (const o of ids) for (const p of cand) if (p.pos === players.get(o)!.pos && !ids.includes(p.id)) all.push({ out: o, in: p.id, d: price(o) - p.cost, g: tot.get(p.id)! - tot.get(o)! });
    let top: { ids: number[]; bank: number; v: number } | null = null;
    const attempt = (moves: C[]) => { const b = bank + moves.reduce((a, c) => a + c.d, 0); if (b < 0) return; const x = ids.map((i) => moves.find((c) => c.out === i)?.in ?? i); if (new Set(x).size < 15 || !ok(x)) return; const v = score(x); if (v > (top?.v ?? cur) + 1e-6) top = { ids: x, bank: b, v }; };
    for (const c of all) if (c.g > 0) attempt([c]);
    if (!top) { const ups = all.filter((c) => c.g > 0).sort((a, b) => b.g - a.g).slice(0, 30), downs = all.filter((c) => c.d > 0).sort((a, b) => b.g - a.g).slice(0, 40); for (const u of ups) for (const d of downs) if (u.out !== d.out && u.in !== d.in && u.g + d.g > -1) attempt([u, d]); }
    if (!top) break; const t = top as { ids: number[]; bank: number; v: number }; ids = t.ids; bank = t.bank; cur = t.v;
  }
  return { ids, bank, points: cur };
}

export interface ChipView { chip: ChipName; gw: number; gain: number; detail: string; window: ChipWindow; ids?: number[] }
/** Expected gain from each chip in each gameweek of the horizon, against holding the current 15. Chips still in hand count, and so does the next set from the gameweek it opens. */
export function chipOptions(s: Snapshot, m: Manager, gws: number[]): ChipView[] {
  const players = new Map(s.players.map((p) => [p.id, p])), pts = pointsFrom(s, "fplz"), ids = m.squad.map((o) => o.id), out: ChipView[] = [];
  const name = (i: number) => players.get(i)!.name;
  for (const window of s.chips.filter((w) => w.start > gws[0] || m.chips.includes(w.name))) for (const gw of gws.filter((g) => g >= window.start && g <= window.stop)) {
    const chip = window.name;
    const l = bestXi(ids.map((id) => ({ id, pos: players.get(id)!.pos, xp: pts(id, gw) ?? 0 })), s.rules);
    if (chip === "3xc") out.push({ chip, gw, window, gain: pts(l.captain, gw) ?? 0, detail: `${name(l.captain)} counted three times` });
    if (chip === "bboost") out.push({ chip, gw, window, gain: l.bench.reduce((a, i) => a + (pts(i, gw) ?? 0), 0), detail: `Bench: ${l.bench.map(name).join(", ")}` });
    if (chip === "freehit") { const r = rebuild(s, m, [gw]); out.push({ chip, gw, window, gain: r.points - l.score, ids: r.ids, detail: `${r.ids.filter((i) => !ids.includes(i)).length} temporary changes, then your squad returns` }); }
    if (chip === "wildcard" && gw === Math.max(gws[0], window.start)) { const rest = gws.filter((g) => g >= gw), r = rebuild(s, m, rest), h = planPoints(ids, rest, pts, players, s.rules)!; out.push({ chip, gw, window, gain: r.points - h.points, ids: r.ids, detail: `${r.ids.filter((i) => !ids.includes(i)).length} permanent changes, scored over ${rest.length} gameweeks` }); }
  }
  return out.sort((a, b) => b.gain - a.gain);
}
