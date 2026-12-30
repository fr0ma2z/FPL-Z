import { describe, expect, it } from "vitest";
import { bestXi, realisedPoints } from "@/lib/lineup";
import { DEFAULT_RULES as R, hitCost, matchPoints, nextFree, saleValue } from "@/lib/rules";
import { buyable, fresh, checkManager, checkSquad, chipOptions, multiPlan, planPoints, pointsFrom, rebuild, singles, type Manager } from "@/lib/decision";
import { advise, blockers, CLEAR_EDGE, lineupChanges, settleLineup, squadLines } from "@/lib/advice";
import { answer, swapIn } from "@/lib/answer";
import { comparePlans, simulateGw } from "@/lib/simulate";
import { demoData, demoSquad } from "@/lib/demo";
import { chipsLeft, estimateFree, nextDouble, unscheduled, weekState } from "@/lib/normalize";
import { availability, expectedFloor, poissonAtLeast, statedReturn } from "@/lib/model";
import type { Player, Pos, Snapshot } from "@/lib/types";

const NOW = Date.parse("2026-12-29T12:00:00Z");
const s = demoData(NOW).snapshot, G = s.nextGw!, gws = s.forecast.gws;
const mgr = (o: Partial<Manager> = {}): Manager => ({ squad: demoSquad(s), bank: 10, free: 1, made: 0, chips: ["wildcard", "freehit", "bboost", "3xc"], confirmed: true, origin: "test", locks: [], excludes: [], watch: [], ...o });

/** The worked example from the brief: a benched 2.7 forward, a 4.0 starter who loses the place, an incoming 6.8. */
function example(): { s: Snapshot; m: Manager } {
  const base = s.players[0], xp = [4, 1, 4, 4, 4, 4, 1, 5, 5, 5, 5, 9, 6, 4, 2.7], pos: Pos[] = [1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4];
  const make = (id: number, p: Pos, e: number, team: number): Player => ({ ...base, id, name: `P${id}`, pos: p, epNext: e, team, cost: 55, status: "a", chance: null, eligible: true, news: "" });
  const players = [...pos.map((p, i) => make(i + 1, p, xp[i], (i % 5) + 1)), make(16, 4, 6.8, 6)];
  return { s: { ...s, players }, m: mgr({ squad: players.slice(0, 15).map((p) => ({ id: p.id, sell: 55 })), bank: 0 }) };
}
describe("brief's worked example", () => {
  it("adds 2.8 to the XI, not 4.1", () => {
    const { s: e, m } = example(), { options, hold } = singles(e, { ...m, free: 1 }, "fpl", [G]), o = options.find((x) => x.move.out === 15 && x.move.in === 16)!;
    expect(o.gross).toBeCloseTo(2.8); expect(o.net).toBeCloseTo(2.8); expect(o.displaced).toBe(hold.lineups[G].xi.find((i) => i === 14)); expect(o.captainChange).toBeNull(); expect(o.lineup.captain).toBe(12);
  });
  it("is 1.2 worse than holding when it costs four points", () => { const { s: e, m } = example(); const o = singles(e, { ...m, free: 0 }, "fpl", [G]).options.find((x) => x.move.out === 15 && x.move.in === 16)!; expect(o.net).toBeCloseTo(-1.2); });
});
describe("FPL rules", () => {
  it("prices sales", () => { expect(saleValue(75, 79)).toBe(77); expect(saleValue(75, 74)).toBe(74); expect(saleValue(75, 76)).toBe(75); });
  it("rolls and spends free transfers", () => { expect(nextFree(1, 0, 5)).toBe(2); expect(nextFree(5, 0, 5)).toBe(5); expect(nextFree(1, 3, 5)).toBe(1); expect(hitCost(0, 1, 4)).toBe(4); expect(hitCost(2, 2, 4)).toBe(0); });
  it("needs 60 minutes for two points and a clean sheet", () => { const r = { min: 59, g: 0, a: 0, cs: 1, gc: 0, saves: 0, dc: 0, bonus: 0, yc: 0 }; expect(matchPoints(2, r, R.scoring)).toBe(1); expect(matchPoints(2, { ...r, min: 60 }, R.scoring)).toBe(6); expect(matchPoints(2, { ...r, min: 60, dc: 10 }, R.scoring)).toBe(8); expect(matchPoints(3, { ...r, dc: 11 }, R.scoring)).toBe(1); });
  it("keeps free transfers through a Free Hit and Wildcard", () => {
    const h = (chips: { name: string; event: number }[], t: number[]) => estimateFree({ current: t.map((n, i) => ({ event: i + 1, event_transfers: n })), chips }, 5);
    expect(h([], [0])).toBe(1); expect(h([], [0, 0, 0])).toBe(3); expect(h([], [0, 1, 1])).toBe(1); expect(h([{ name: "wildcard", event: 3 }], [0, 0, 9])).toBe(2);
  });
  it("expires chips with their half", () => { const w = [{ id: 1, name: "3xc" as const, start: 1, stop: 19 }, { id: 2, name: "3xc" as const, start: 20, stop: 38 }]; expect(chipsLeft(w, [{ name: "3xc", event: 5 }], 18)).toEqual([]); expect(chipsLeft(w, [{ name: "3xc", event: 5 }], 20)).toEqual(["3xc"]); expect(chipsLeft(w, [], 20)).toHaveLength(1); });
});
describe("squad checks", () => {
  const by = new Map(s.players.map((p) => [p.id, p])), ids = demoSquad(s).map((o) => o.id);
  it("accepts a legal 15", () => expect(checkManager(mgr(), by, s.rules)).toEqual([]));
  it("rejects a duplicate, an unknown player and a short squad", () => { expect(checkSquad([...ids.slice(0, 14), ids[0]], by, s.rules).join()).toMatch(/twice/); expect(checkSquad([...ids.slice(0, 14), 99999], by, s.rules).join()).toMatch(/no longer/); expect(checkSquad(ids.slice(0, 14), by, s.rules).length).toBeGreaterThan(0); });
  it("rejects a fourth player from one club", () => { const four = s.players.filter((p) => p.team === 1).slice(0, 4).map((p) => p.id); expect(checkSquad([...four, ...ids.slice(4)], by, s.rules).join()).toMatch(/More than 3/); });
  it("rejects a selling price above today's price and a negative bank", () => { const m = mgr(); expect(checkManager({ ...m, squad: m.squad.map((o, i) => (i ? o : { ...o, sell: o.sell + 1 })) }, by, s.rules).join()).toMatch(/selling price/); expect(checkManager(mgr({ bank: -1 }), by, s.rules).join()).toMatch(/bank/); expect(checkManager(mgr({ free: 6 }), by, s.rules).join()).toMatch(/Free transfers/); });
});
describe("transfer search", () => {
  it("only returns affordable, legal, unlocked and unexcluded moves", () => {
    const m = mgr({ bank: 3 }), by = new Map(s.players.map((p) => [p.id, p])); m.locks = [m.squad[3].id]; const first = singles(s, m, "fplz", [G]).options[0]; m.excludes = [first.move.in];
    const { options } = singles(s, m, "fplz", [G]); expect(options.length).toBeGreaterThan(20);
    for (const o of options) { expect(o.bank).toBeGreaterThanOrEqual(0); expect(o.move.out).not.toBe(m.squad[3].id); expect(o.move.in).not.toBe(first.move.in); expect(checkSquad(m.squad.map((q) => (q.id === o.move.out ? o.move.in : q.id)), by, s.rules)).toEqual([]); expect(by.get(o.move.in)!.status).toBe("a"); }
  });
  it("does not charge again for hits already taken", () => expect(singles(s, mgr({ free: 1, made: 3 }), "fplz", [G]).options[0].hit).toBe(0));
  it("stops at FPL's transfer cap", () => expect(singles({ ...s, rules: { ...s.rules, transferCap: 2 } }, mgr({ made: 2 }), "fplz", [G]).options).toEqual([]));
  it("refuses to score a squad with a missing estimate, and never repeats FPL's one-week number", () => { const m = mgr(), broken = { ...s, players: s.players.map((p) => (p.id === m.squad[0].id ? { ...p, epNext: null } : p)) }; expect(() => singles(broken, m, "fpl", [G])).toThrow(/No FPL estimate/); expect(() => singles(s, m, "fpl", [G, G + 1])).toThrow(); });
});
describe("lineups after the whistle", () => {
  const l = bestXi([...([1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4] as Pos[])].map((pos, i) => ({ id: i + 1, pos, xp: 10 - i * 0.3 })), R);
  it("orders the bench with the goalkeeper first", () => expect(l.bench[0]).toBe(2));
  it("uses autosubs only when the formation stays legal, and falls back to the vice-captain", () => {
    const of = (gone: number[]) => (id: number) => ({ pts: gone.includes(id) ? 0 : id === l.captain ? 10 : 2, min: gone.includes(id) ? 0 : 90 });
    expect(realisedPoints(l, of([]), R)).toBe(40); expect(realisedPoints(l, of([l.captain]), R)).toBe(24);
    expect(realisedPoints(l, of([l.captain, l.vice]), R)).toBe(22); expect(realisedPoints(l, of(l.bench), R)).toBe(40);
  });
});
describe("model", () => {
  it("separates doubles, blanks, undated and unscheduled matches", () => {
    const f = s.fixtures; const dbl = s.clubs.find((c) => weekState(f, c.id, G + 1) === "double")!, blank = s.clubs.find((c) => weekState(f, c.id, G + 2) === "blank")!;
    expect(dbl).toBeTruthy(); expect(nextDouble(s)).toBe(G + 1); expect(nextDouble({ ...s, fixtures: [] })).toBeNull(); expect(nextDouble({ ...s, nextGw: null })).toBeNull(); expect(s.clubs.some((c) => weekState(f, c.id, G + 4) === "undated")).toBe(true); expect(s.clubs.some((c) => unscheduled(f, c.id).length > 0)).toBe(true);
    const p = s.players.find((x) => x.team === dbl.id && x.status === "a" && (x.starts ?? 0) > 9)!, q = s.players.find((x) => x.team === blank.id)!;
    expect(s.forecast.players[p.id].gws[G + 1].xp).toBeGreaterThan(1.5 * s.forecast.players[p.id].gws[G].xp * 0.8); expect(s.forecast.players[p.id].gws[G + 1].fixtures).toBe(2); expect(s.forecast.players[q.id].gws[G + 2].xp).toBe(0);
  });
  it("varies by fixture instead of repeating one number", () => { const p = s.forecast.players[s.players.find((x) => x.status === "a" && (x.starts ?? 0) > 9)!.id]; expect(new Set(gws.map((g) => p.gws[g].xp)).size).toBeGreaterThan(3); });
  it("treats availability apart from starting", () => {
    const p = { id: 1, team: 1, pos: 3 as Pos, cost: 60, status: "d", chance: 75, news: "" }, d = "2026-12-30T18:00:00Z";
    expect(availability(p, 0, d, d).p).toBe(0.75); expect(availability({ ...p, chance: null }, 0, d, d).note).toMatch(/no published chance/); expect(availability({ ...p, status: "a", chance: null }, 0, d, d)).toEqual({ p: 1, note: null });
    const out = { ...p, status: "i", chance: 0, news: "Knee injury - Expected back 10 Jan" }; expect(availability(out, 0, d, d).p).toBe(0); expect(availability(out, 3, "2027-01-16T11:00:00Z", d).p).toBe(1); expect(availability({ ...out, news: "Unknown return date" }, 5, "2027-02-16T11:00:00Z", d).p).toBe(0);
    expect(statedReturn("Expected back 10 Jan", d)!.toISOString()).toMatch(/^2027-01-10/);
  });
  it("does the Poisson sums", () => { expect(poissonAtLeast(2, 1)).toBeCloseTo(1 - Math.exp(-2)); expect(expectedFloor(3, 1)).toBeCloseTo(3, 4); });
  it("simulates to the same averages as the forecast", () => {
    const ps = s.players.filter((p) => (p.starts ?? 0) > 8 && p.status === "a").slice(0, 40), o = simulateGw(s.forecast, ps, G, s.rules, 4000, 1); let a = 0, b = 0;
    for (const p of ps) { a += o.get(p.id)!.reduce((x, y) => x + y.pts, 0) / 4000; b += s.forecast.players[p.id].gws[G].xp; } expect(Math.abs(a / b - 1)).toBeLessThan(0.06);
  });
});
describe("planner and chips", () => {
  const m = mgr({ free: 2 }), three = gws.slice(0, 3);
  it("never does worse than holding, respects budget and carries transfers", () => {
    const r = multiPlan(s, m, three); expect(r.best.net).toBeGreaterThanOrEqual(r.hold.net); expect(r.hold.weeks.map((w) => w.free)).toEqual([2, 3, 4]);
    let f = 2; for (const w of r.best.weeks) { expect(w.bank).toBeGreaterThanOrEqual(0); expect(w.free).toBe(f); expect(w.hit).toBe(hitCost(f, w.moves.length, 4)); f = nextFree(f, w.moves.length, 5); }
  });
  it("values chips inside their window and builds legal squads", () => {
    const c = chipOptions(s, m, three), by = new Map(s.players.map((p) => [p.id, p])); expect(c.filter((x) => x.chip === "3xc")).toHaveLength(3); expect(c.filter((x) => x.chip === "wildcard")).toHaveLength(1);
    for (const x of c) { expect(x.gain).toBeGreaterThanOrEqual(-1e-9); if (x.ids) expect(checkSquad(x.ids, by, s.rules)).toEqual([]); }
    expect(rebuild(s, m, [G]).bank).toBeGreaterThanOrEqual(0); expect(chipOptions(s, { ...m, chips: [] }, three)).toEqual([]);
  });
  it("plans the next set of chips from the gameweek it opens, also when this half's are gone", () => {
    const opens = s.chips.find((c) => c.name === "3xc" && c.start > G)!.start, c = chipOptions(s, { ...m, chips: [] }, gws); expect(opens).toBeGreaterThan(G); expect(gws).toContain(opens);
    expect(c.every((x) => x.gw >= opens && x.window.start === opens)).toBe(true); expect(c.filter((x) => x.chip === "3xc").map((x) => x.gw).sort((a, b) => a - b)).toEqual(gws.filter((g) => g >= opens)); expect(c.filter((x) => x.chip === "wildcard").map((x) => x.gw)).toEqual([opens]);
  });
  it("gives the same simulated answer for the same seed", () => { const h = singles(s, m, "fplz", [G]).hold.lineups, a = comparePlans(s.forecast, s.players, h, h, 0, s.rules, 200); expect(a.diff).toBe(0); expect(a.pSame).toBe(1); expect(comparePlans(s.forecast, s.players, h, h, 4, s.rules, 200).diff).toBe(-4); });
});
describe("advice", () => {
  it("returns every field of the decision contract", () => { const d = advise(s, mgr(), "fplz", [G], NOW).decision; for (const k of "as_of season deadline source_freshness confidence_basis manager_state_confirmed horizon projection_version moves hold_points plan_points_before_hits incremental_hit net_gain cash_left_tenths xi bench captain vice reasons risks missing_inputs alternatives".split(" ")) expect(d).toHaveProperty(k); expect(d.net_gain).toBeCloseTo(d.plan_points_before_hits! - d.hold_points! - d.incremental_hit!); expect(d.xi).toHaveLength(11); });
  it("advises on an imported squad and says what is estimated", () => { const d = advise(s, mgr({ confirmed: false }), "fplz", [G], NOW).decision; expect(d.verdict).not.toBe("blocked"); expect(d.manager_state_confirmed).toBe(false); expect(d.missing_inputs.join()).toMatch(/worked out from public data/); expect(advise(s, mgr({ squad: [] }), "fplz", [G], NOW).decision.verdict).toBe("blocked"); });
  it("gives every owned player one line and one clear first swap", () => {
    const m = mgr({ locks: [demoSquad(s)[0].id] }), a = advise(s, m, "fplz", gws.slice(0, 3), NOW), l = squadLines(m, a.hold!, a.options, G, a.decision.verdict !== "hold"); expect(l).toHaveLength(15); expect(l.filter((x) => x.starts)).toHaveLength(11); expect(l[0].action).toBe("locked"); expect(l.filter((x) => x.action === "swap").length).toBeLessThanOrEqual(1);
    for (const x of l) { if (x.best) expect(x.best.net).toBe(Math.max(...a.options.filter((o) => o.move.out === x.id).map((o) => o.net))); if (x.action === "swap" || x.action === "upgrade") expect(x.best!.net).toBeGreaterThanOrEqual(0.5); }
  });
  it("blocks stale data, a passed deadline and an unclear window", () => {
    const live: Snapshot = { ...s, mode: "live", sources: [{ name: "FPL players and prices", retrievedAt: new Date(NOW).toISOString(), stale: false, error: null }] };
    expect(blockers(live, NOW)).toEqual([]); expect(blockers(live, NOW + 2 * 3600_000).join()).toMatch(/hour old/); expect(blockers(live, Date.parse(s.deadline!) + 1).join()).toMatch(/passed/); expect(blockers({ ...live, windowAmbiguous: true }, NOW).join()).toMatch(/between gameweeks/); expect(blockers({ ...live, deadline: null }, NOW).join()).toMatch(/not published/);
  });
  it("advises holding when the best move only loses points", () => { const e = example(), d = advise(e.s, { ...e.m, free: 0 }, "fpl", [G], NOW).decision; expect(d.net_gain).toBeCloseTo(-1.2); expect(d.verdict).toBe("hold"); expect(d.captain).toBe(12); });
  it("recommends the same move when it is free", () => { const e = example(), d = advise(e.s, e.m, "fpl", [G], NOW).decision; expect(d.net_gain).toBeCloseTo(2.8);
    // The simulation runs on FPL Z's own forecast, so FPL's number alone is not enough when the two disagree.
    expect(d.verdict).toBe(d.simulation!.pBetter < CLEAR_EDGE ? "hold" : "move");
    const f = e.s.forecast, sure = structuredClone(f), match = Object.values(f.matches).find((x) => x.gw === G && (x.home === 6 || x.away === 6))!; sure.players[16].sim[G] = [{ ...Object.values(f.players).find((p) => p.sim[G]?.length)!.sim[G][0], fixture: match.id, pStart: 1, p60s: 1, goalShare: 0.9 }];
    const b = advise({ ...e.s, forecast: sure }, e.m, "fpl", [G], NOW).decision; expect(b.verdict).toBe("move"); expect(b.headline).toMatch(/^Sell/);
  });
  it("never suggests undoing a fresh transfer, but still compares it when asked", () => {
    const m = mgr({ free: 2 }), top = singles(s, m, "fplz", [G]).options.find((o) => buyable(s.players.find((p) => p.id === o.move.out)!))!.move, r = mgr({ free: 2, recent: [{ out: top.in, in: top.out, gw: G - 1, time: "2026-12-28T17:00:00Z" }] });
    const a = advise(s, r, "fplz", [G], NOW); expect(a.options.some((o) => o.move.in === top.in || o.move.out === top.out)).toBe(false); expect(a.decision.reasons.join()).toMatch(/does not suggest undoing/);
    const p = advise(s, r, "fplz", [G], NOW, top); expect(p.top!.move).toEqual(top); expect(p.decision.reasons.join()).toMatch(/would undo a move you made/);
    const plan = multiPlan(s, r, [G, G + 1]).best.weeks.flatMap((w) => w.moves); expect(plan.some((x) => x.in === top.in || x.out === top.out)).toBe(false);
    expect(singles(s, { ...r, recent: [{ ...r.recent![0], gw: G - 3 }] }, "fplz", [G]).options.some((o) => o.move.in === top.in && o.move.out === top.out)).toBe(true);
  });
  it("says when a suggestion buys back a player sold earlier in the season", () => { const top = singles(s, mgr(), "fplz", [G]).options[0].move, d = advise(s, mgr({ recent: [{ out: 99998, in: mgr().squad.find((o) => o.id !== top.out)!.id, gw: G - 1, time: "" }, { out: top.in, in: 99999, gw: G - 5, time: "" }] }), "fplz", [G], NOW).decision; expect(d.moves[0]).toEqual(top); expect(d.reasons[0]).toMatch(new RegExp(`GW${G - 5}, so this would buy the same player back|coin flip`)); expect(d.reasons.join()).toMatch(/buy the same player back/); });
  it("pairs lineup changes by position and leaves an unchanged eleven alone", () => { const h = singles(s, mgr(), "fplz", [G]).hold.lineups[G], p = pointsFrom(s, "fplz"), xp = (i: number) => p(i, G)!; expect(lineupChanges(h, h, xp)).toEqual([]); const k = h.bench.find((i) => h.pos[i] === 1)!, was = { ...h, xi: h.xi.map((i) => (h.pos[i] === 1 ? k : i)) }; expect(lineupChanges(was, h, xp)).toEqual([{ in: h.xi.find((i) => h.pos[i] === 1), out: k }]); });
  it("keeps the manager's pick when a lineup change is a close call", () => {
    const h = singles(s, mgr(), "fplz", [G]).hold.lineups[G], best = h.xi.find((i) => h.pos[i] === 1)!, k = h.bench.find((i) => h.pos[i] === 1)!, was = { ...h, xi: h.xi.map((i) => (i === best ? k : i)), bench: h.bench.map((i) => (i === k ? best : i)) };
    const near = settleLineup(was, h, (i) => (i === best ? 3.9 : i === k ? 3.5 : 4)); expect(near.close).toEqual([{ in: best, out: k }]); expect(new Set(near.lineup.xi)).toEqual(new Set(was.xi)); expect(near.lineup.bench).toContain(best); expect(near.lineup.score).toBeCloseTo(h.score - 0.4);
    const far = settleLineup(was, h, (i) => (i === best ? 4.5 : i === k ? 3.5 : 4)); expect(far.close).toEqual([]); expect(far.lineup).toEqual(h);
  });
  it("lets a new signing go once FPL flags them", () => { const m = mgr(), id = m.squad[5].id, r = { ...m, recent: [{ out: 99999, in: id, gw: G - 1, time: "" }] }; expect(fresh(s, r, G).bought.has(id)).toBe(true); expect(fresh({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, status: "i" } : p)) }, r, G).bought.has(id)).toBe(false); });
  it("holds when a move is close to a coin flip, and acts only on a clear edge", () => {
    const seen = new Set<string>(); for (const g of gws) for (const o of [mgr(), mgr({ bank: 60 }), mgr({ bank: 0 })]) { const { decision: d, top } = advise(s, o, "fplz", [g], NOW), w = d.simulation!.pBetter; if (d.verdict === "hold") { seen.add("hold"); expect(d.captain).toBe(singles(s, o, "fplz", [g]).hold.lineups[g].captain); } else { seen.add("act"); expect(w).toBeGreaterThanOrEqual(CLEAR_EDGE); expect(top!.net).toBeGreaterThanOrEqual(0.5); } if (/coin flip/.test(d.headline)) { seen.add("flip"); expect(w).toBeLessThan(CLEAR_EDGE); expect(d.verdict).toBe("hold"); } }
    expect([...seen].sort()).toEqual(["act", "flip", "hold"]);
  });
  it("counts free transfers through a season with hits, chips and rolled weeks", () => { const t = [0, 0, 2, 0, 3, 1, 1, 1, 1, 2, 1, 1, 9, 9, 0, 0, 2, 1]; expect(estimateFree({ current: t.map((n, i) => ({ event: i + 1, event_transfers: n })), chips: [{ name: "freehit", event: 13 }, { name: "wildcard", event: 14 }] }, 5)).toBe(2); });
  it("scores a plan the same way twice", () => { const p = pointsFrom(s, "fplz"), by = new Map(s.players.map((q) => [q.id, q])), ids = demoSquad(s).map((o) => o.id); expect(planPoints(ids, gws, p, by, s.rules)!.points).toBe(planPoints(ids, gws, p, by, s.rules)!.points); });
});

describe("one answer", () => {
  it("gives the plan the same first move as the suggestions", () => { const m = mgr(), a = answer(s, m, NOW); if ("blocked" in a) throw new Error("blocked"); expect(a.gws).toEqual(gws); const p = multiPlan(s, m, gws, { first: a.first }); expect(p.best.weeks[0].moves).toEqual(a.first); const none = multiPlan(s, m, gws, { first: [] }); expect(none.best.weeks[0].moves).toEqual([]); });
  it("shows one team to copy: the suggested lineup already has the transfer made", () => {
    const e = example(), f = e.s.forecast, sure = structuredClone(f), match = Object.values(f.matches).find((x) => x.gw === G && (x.home === 6 || x.away === 6))!; sure.players[16].sim[G] = [{ ...Object.values(f.players).find((p) => p.sim[G]?.length)!.sim[G][0], fixture: match.id, pStart: 1, p60s: 1, goalShare: 0.9 }];
    let acted = 0; for (const s1 of [s, { ...e.s, forecast: sure }]) for (const free of [1, 2]) {
      const m = s1 === s ? mgr({ free }) : { ...e.m, free }, l = singles(s1, m, "fplz", [G]).hold.lineups[G], a = answer(s1, { ...m, picked: { gw: G - 1, captainX: 2, lineup: l } }, NOW); if ("blocked" in a) throw new Error("blocked");
      const all = [...a.lineup.xi, ...a.lineup.bench]; expect(a.lineup.xi).toHaveLength(11); expect(new Set(all).size).toBe(15); expect(a.lineup.xi).toContain(a.lineup.captain); expect([...a.was!.xi, ...a.was!.bench].sort()).toEqual([...all].sort());
      for (const x of a.first) { expect(all).toContain(x.in); expect(all).not.toContain(x.out); } if (a.act) acted++; else expect(all.sort()).toEqual(m.squad.map((o) => o.id).sort());
    }
    expect(acted).toBeGreaterThan(0);
  });
  it("swaps one player on a team sheet and keeps the armband in place", () => { const l = singles(s, mgr(), "fplz", [G]).hold.lineups[G], x = swapIn(l, { out: l.captain, in: 99999 }); expect(x.captain).toBe(99999); expect(x.xi).not.toContain(l.captain); expect(x.pos[99999]).toBe(l.pos[l.captain]); expect(l.captain).not.toBe(99999); });
  it("waits while the current gameweek is still being played", () => {
    const e = example(), of = (x: Snapshot) => advise(x, e.m, "fpl", [G], NOW).decision, f = e.s.forecast, sure = structuredClone(f), match = Object.values(f.matches).find((x) => x.gw === G && (x.home === 6 || x.away === 6))!; sure.players[16].sim[G] = [{ ...Object.values(f.players).find((p) => p.sim[G]?.length)!.sim[G][0], fixture: match.id, pStart: 1, p60s: 1, goalShare: 0.9 }];
    const x = { ...e.s, forecast: sure, currentGw: G - 1 }, playing = { ...x, fixtures: [...x.fixtures, { ...x.fixtures[0], id: 99999, gw: G - 1, finished: false }] }; expect(of(x).verdict).toBe("move"); expect(of(playing)).toMatchObject({ verdict: "wait", wait_for: `Gameweek ${G - 1} ends` });
  });
});
