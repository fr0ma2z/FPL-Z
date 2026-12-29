import { checkManager, fresh, FRESH_GWS, pointsFrom, singles, type Manager, type Option, type Plan, type Source } from "./decision";
import { comparePlans, type Compared } from "./simulate";
import { planPoints } from "./decision";
import type { Lineup } from "./lineup";
import type { Snapshot } from "./types";

export type Verdict = "move" | "wait" | "hold" | "blocked";
/** Machine-readable decision, as specified in docs/SPEC.md. Every number comes from code. */
export interface Decision {
  verdict: Verdict; headline: string;
  /** What a "wait" verdict is waiting for. */
  wait_for: string | null;
  as_of: string; season: string; deadline: string | null; source_freshness: { name: string; retrieved_at: string | null; stale: boolean }[];
  confidence_basis: string; manager_state_confirmed: boolean; horizon: number[]; projection_version: string;
  moves: { out: number; in: number }[]; hold_points: number | null; plan_points_before_hits: number | null; incremental_hit: number | null; net_gain: number | null;
  cash_left_tenths: number | null; xi: number[]; bench: number[]; captain: number | null; vice: number | null;
  reasons: string[]; risks: string[]; missing_inputs: string[]; would_change: string[];
  alternatives: { out: number; in: number; net_gain: number; cash_left_tenths: number }[];
  simulation: Compared | null;
}
export interface Advice { decision: Decision; hold: Plan | null; options: Option[]; top: Option | null }

/** Forecast gains under this size have not been shown to beat holding, so they never trigger a move. */
export const MIN_GAIN = 0.5;
/** Share of simulations a move must win outright before it is a headline. Below this it is close to a coin flip. Ties count against moving. */
export const CLEAR_EDGE = 0.55;
const STALE_MS = 60 * 60 * 1000;

export function blockers(s: Snapshot, now: number): string[] {
  if (s.mode === "demo") return [];
  const out: string[] = [];
  if (!s.nextGw || !s.deadline) out.push("FPL has not published a next deadline.");
  else if (now >= Date.parse(s.deadline)) out.push("This deadline has passed. Refresh for the next gameweek.");
  if (s.windowAmbiguous) out.push("FPL is updating between gameweeks. Advice returns once the new window is clear.");
  if (s.sources.some((x) => x.name.startsWith("FPL") && (x.stale || !x.retrievedAt || now - Date.parse(x.retrievedAt) > STALE_MS))) out.push("The FPL data is more than an hour old or the last refresh failed. Refresh before deciding.");
  return out;
}

export function advise(s: Snapshot, m: Manager, source: Source, gws: number[], now: number, pick?: { out: number; in: number }): Advice {
  const name = (i: number) => s.players.find((p) => p.id === i)?.name ?? `#${i}`, by = new Map(s.players.map((p) => [p.id, p]));
  const base: Decision = {
    verdict: "blocked", headline: "", wait_for: null, as_of: s.asOf, season: s.season, deadline: s.deadline, source_freshness: s.sources.map((x) => ({ name: x.name, retrieved_at: x.retrievedAt, stale: x.stale })),
    confidence_basis: source === "fplz" ? "FPL Z fixture model, tested on 42 held-out gameweeks" : "FPL's own next-gameweek estimate", manager_state_confirmed: m.confirmed, horizon: gws,
    projection_version: source === "fplz" ? s.forecast.version : "fpl-ep_next", moves: [], hold_points: null, plan_points_before_hits: null, incremental_hit: null, net_gain: null, cash_left_tenths: null,
    xi: [], bench: [], captain: null, vice: null, reasons: [], risks: [], missing_inputs: [], would_change: [], alternatives: [], simulation: null,
  };
  const stop = [...blockers(s, now), ...(m.squad.length ? checkManager(m, by, s.rules) : ["Import your FPL team first."])];
  if (stop.length) return { decision: { ...base, headline: stop[0], missing_inputs: stop }, hold: null, options: [], top: null };
  const { hold, options } = singles(s, m, source, gws), all = pick ? singles(s, m, source, gws, { includeDoubtful: true, includeFresh: true }).options : options;
  const top = pick ? all.find((o) => o.move.out === pick.out && o.move.in === pick.in) ?? null : options[0] ?? null;
  const first = hold.lineups[gws[0]], d: Decision = { ...base, hold_points: hold.points, xi: first.xi, bench: first.bench, captain: first.captain, vice: first.vice };
  const doubts = m.squad.filter((o) => { const p = by.get(o.id)!; return p.status !== "a" || (p.chance != null && p.chance < 100); }).map((o) => by.get(o.id)!);
  for (const p of doubts) d.missing_inputs.push(`${p.name}: ${p.news || "flagged by FPL with no detail"}`);
  if (!m.confirmed) d.missing_inputs.push("Selling prices and free transfers are worked out from public data. Check them on My team.");
  if (source === "fpl") d.risks.push("FPL's estimate covers one gameweek and does not explain its inputs.");
  d.risks.push("European and cup minutes are not in the forecast.");
  if (!top) return { decision: { ...d, verdict: "hold", headline: pick ? "That move is not legal with your squad, bank and prices" : "No legal upgrade is available. Hold." }, hold, options, top };
  const ids = m.squad.map((o) => (o.id === top.move.out ? top.move.in : o.id)), plan = planPoints(ids, gws, pointsFrom(s, source), by, s.rules)!;
  const sim = comparePlans(s.forecast, s.players, hold.lineups, plan.lineups, top.hit, s.rules, gws.length > 2 ? 2000 : 4000);
  Object.assign(d, { moves: [top.move], plan_points_before_hits: plan.points, incremental_hit: top.hit, net_gain: top.net, cash_left_tenths: top.bank, simulation: sim });
  const pIn = by.get(top.move.in)!, pOut = by.get(top.move.out)!;
  d.reasons.push(top.startsNow ? (top.displaced ? `${pIn.name} would start and ${name(top.displaced)} would drop to the bench.` : `${pIn.name} would take ${pOut.name}'s place in the starting XI.`) : `${pIn.name} would start on your bench in GW${gws[0]}.`);
  if (top.captainChange) d.reasons.push(`Captaincy would move from ${name(top.captainChange.from)} to ${name(top.captainChange.to)}.`);
  if (top.hit) d.reasons.push(`The move costs ${top.hit} points because you have no free transfer left.`);
  const playing = s.currentGw != null && s.currentGw !== gws[0] && s.fixtures.some((f) => f.gw === s.currentGw && !f.finished);
  const small = top.net > 0 && top.net < MIN_GAIN, flip = !small && top.net > 0 && sim.pBetter < CLEAR_EDGE, close = small || flip, news = doubts.some((p) => p.id === pOut.id || first.xi.includes(p.id)) || pIn.status !== "a" || (pIn.chance != null && pIn.chance < 100);
  if (pIn.chance != null && pIn.chance < 100) d.risks.push(`${pIn.name} is flagged: ${pIn.news || "no detail"}.`);
  const start = s.forecast.players[pIn.id]?.gws[gws[0]]?.pStart; if (start != null && start < 0.7) d.risks.push(`${pIn.name} has a ${Math.round(start * 100)}% modelled chance of starting.`);
  d.would_change.push(top.net > 0 ? `A drop of ${top.net.toFixed(1)} points in ${pIn.name}'s forecast would make holding better.` : `The gain would need to rise by ${(-top.net).toFixed(1)} points to break even.`);
  if (doubts.length) d.would_change.push(`Team news on ${doubts.map((p) => p.name).join(", ")}.`);
  if (top.hit && top.gross > 0) d.would_change.push(`With a free transfer the same move would be ${top.gross >= 0 ? "+" : ""}${top.gross.toFixed(1)}.`);
  d.alternatives = options.filter((o) => o !== top && o.move.in !== top.move.in).slice(0, 2).map((o) => ({ ...o.move, net_gain: o.net, cash_left_tenths: o.bank }));
  d.verdict = top.net <= 0 || close ? "hold" : news || playing ? "wait" : "move";
  // Waiting costs nothing while the current gameweek is still being played, and its injuries and minutes can change the answer.
  if (d.verdict === "wait") d.wait_for = playing ? `Gameweek ${s.currentGw} ends` : "there is team news";
  if (d.verdict !== "hold") Object.assign(d, { xi: top.lineup.xi, bench: top.lineup.bench, captain: top.lineup.captain, vice: top.lineup.vice });
  if (flip) d.reasons.unshift(`${pIn.name} for ${pOut.name} beats keeping your team in only ${Math.round(sim.pBetter * 100)}% of simulations. That is close to a coin flip, so it is not worth a transfer.`);
  // What the person just did comes first when it shaped the answer.
  const f = fresh(s, m, gws[0]), last = (m.recent ?? []).filter((x) => gws[0] - x.gw <= FRESH_GWS);
  const undone = last.filter((x) => (pick ? x.in === top.move.out || x.out === top.move.in : f.bought.has(x.in) && m.squad.some((o) => o.id === x.in)));
  const back = (m.recent ?? []).find((x) => x.out === top.move.in);
  if (back && !(pick && undone.length)) d.reasons.unshift(`You sold ${pIn.name} in GW${back.gw}, so this would buy the same player back.`);
  if (undone.length) d.reasons.push(pick ? `This would undo a move you made for GW${undone[0].gw}.` : `You brought in ${undone.map((x) => name(x.in)).join(", ")} in the last two gameweeks, so FPL Z does not suggest undoing that.`);
  if (source === "fplz" && pIn.epNext != null && pOut.epNext != null && pIn.epNext < pOut.epNext) d.risks.push(`FPL's own estimate for GW${gws[0]} prefers ${pOut.name} (${pOut.epNext.toFixed(1)}) to ${pIn.name} (${pIn.epNext.toFixed(1)}).`);
  d.headline = d.verdict === "move" ? `Sell ${pOut.name}, buy ${pIn.name}` : d.verdict === "wait" ? `Wait until ${d.wait_for}, then sell ${pOut.name} for ${pIn.name}` : flip ? pick ? "Keep your team: this swap is close to a coin flip" : "Save the transfer: the best swap is close to a coin flip" : small ? "Save the transfer: the best gain is too small to trust" : "Save the transfer: no move beats holding";
  return { decision: d, hold, options, top };
}

export type Action = "swap" | "upgrade" | "keep" | "locked";
export interface SquadLine { id: number; action: Action; best: Option | null; starts: boolean }
/** One line per owned player: the best legal replacement, and whether it clears the minimum gain. Only the first is the recommended transfer, and only when the verdict is to act. */
export function squadLines(m: Manager, hold: Plan, options: Option[], first: number, act: boolean): SquadLine[] {
  const best = new Map<number, Option>(); for (const o of options) if (!best.has(o.move.out)) best.set(o.move.out, o);
  const top = act && options[0] && options[0].net >= MIN_GAIN ? options[0].move.out : null;
  return m.squad.map((o) => { const b = best.get(o.id) ?? null; return { id: o.id, best: b, starts: hold.lineups[first].xi.includes(o.id), action: m.locks.includes(o.id) ? "locked" : o.id === top ? "swap" : b && b.net >= MIN_GAIN ? "upgrade" : "keep" }; });
}

/** Who comes into the eleven and for whom. Players in the same position are paired first, best forecast with weakest. */
export function lineupChanges(was: Lineup, next: Lineup, xp: (id: number) => number): { in: number; out: number }[] {
  const ins = next.xi.filter((i) => !was.xi.includes(i)).sort((a, b) => xp(b) - xp(a)), outs = was.xi.filter((i) => !next.xi.includes(i)).sort((a, b) => xp(a) - xp(b)), pairs: { in: number; out: number }[] = [];
  const take = (same: boolean) => { for (const i of [...ins]) { const k = outs.findIndex((o) => !same || was.pos[o] === next.pos[i]); if (k < 0) continue; pairs.push({ in: i, out: outs.splice(k, 1)[0] }); ins.splice(ins.indexOf(i), 1); } };
  take(true); take(false); return pairs.sort((a, b) => xp(b.in) - xp(b.out) - (xp(a.in) - xp(a.out)));
}
/** The best eleven, but close calls between two players in one position stay as the manager picked them. */
export function settleLineup(was: Lineup, next: Lineup, xp: (id: number) => number): { lineup: Lineup; close: { in: number; out: number }[] } {
  const close = lineupChanges(was, next, xp).filter((x) => was.pos[x.in] === was.pos[x.out] && xp(x.in) - xp(x.out) < MIN_GAIN && next.bench.includes(x.out) && x.in !== next.captain && x.in !== next.vice);
  const lineup = close.reduce<Lineup>((l, x) => { const d = xp(x.in) - xp(x.out); return { ...l, xi: l.xi.map((i) => (i === x.in ? x.out : i)), bench: l.bench.map((i) => (i === x.out ? x.in : i)), score: l.score - d, base: l.base - d }; }, next);
  return { lineup, close };
}
