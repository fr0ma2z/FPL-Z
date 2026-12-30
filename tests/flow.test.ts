import { describe, expect, it } from "vitest";
import { addTransfer, answer, carryOut, dropTransfer, settled, swaps, undo, untouched, worth, type Answer } from "@/lib/answer";
import { work } from "@/lib/brain";
import { checkManager, pointsFrom, singles, type Manager } from "@/lib/decision";
import { demoData, demoPicked, demoSquad } from "@/lib/demo";
import { score } from "@/lib/score";
import type { Snapshot } from "@/lib/types";

const NOW = Date.parse("2026-12-29T12:00:00Z"), s = demoData(NOW).snapshot, G = s.nextGw!, C = s.currentGw!, by = new Map(s.players.map((p) => [p.id, p])), xp = (i: number) => pointsFrom(s, "fplz")(i, G) ?? 0;
const mgr = (o: Partial<Manager> = {}): Manager => ({ squad: demoSquad(s), bank: 10, free: 1, made: 0, chips: [], confirmed: true, origin: "test", locks: [], excludes: [], watch: [], gw: C, picked: demoPicked(s), ...o });
const ask = (m: Manager, x: Snapshot = s): Answer => { const a = answer(x, m, NOW); if ("blocked" in a) throw new Error(a.blocked.join()); return a; };

describe("after the person makes the changes", () => {
  const m = mgr(), a = ask(m), top = a.advice.top!, after = carryOut(m, { ...a, act: true, first: [top.move], lineup: top.lineup, was: a.was }, s, "2026-12-29T13:00:00Z", "log-1");
  it("moves the squad, the money and the free transfers along", () => {
    expect(after.squad.map((o) => o.id)).toContain(top.move.in); expect(after.squad.map((o) => o.id)).not.toContain(top.move.out); expect(after).toMatchObject({ bank: top.bank, free: 0, made: 1 });
    expect(after.recent![0]).toMatchObject({ ...top.move, gw: G }); expect(after.set).toMatchObject({ gw: G, log: "log-1" }); expect(checkManager(after, by, s.rules)).toEqual([]);
  });
  it("then has nothing more to ask of them", () => { const b = ask(after); expect(b).toMatchObject({ act: false, done: true, first: [] }); expect(settled(b)).toBe(true); expect(swaps(b, xp)).toEqual([]); expect(b.lineup.captain).toBe(top.lineup.captain); });
  it("speaks up again when one of the eleven is ruled out", () => { const id = after.set!.lineup.xi.find((i) => i !== top.lineup.captain && by.get(i)!.pos > 1)!, b = ask(after, { ...s, players: s.players.map((p) => (p.id === id ? { ...p, status: "i", chance: 0, news: "Knee injury" } : p)) }); expect(b.done).toBe(false); });
  it("goes back to exactly what it was after a tap by mistake", () => { expect(undo(after)).toEqual({ ...m, set: undefined, recent: undefined }); expect(undo(m)).toEqual({ ...m, set: undefined }); });
  it("goes back just as well after the app was closed and opened again", () => { const saved = (x: Manager) => JSON.parse(JSON.stringify(x)) as Manager, kept = carryOut(m, { ...a, act: false, first: [] }, s, "2026-12-29T13:00:00Z", "log-2"); for (const x of [after, kept]) { const b = undo(saved(x)); expect(b.set).toBeUndefined(); expect(b.recent).toBeUndefined(); expect(b.squad).toEqual(m.squad); } const t = dropTransfer(saved(addTransfer(m, top.move, s, "2026-12-29T13:00:00Z"))); expect(t.recent).toBeUndefined(); expect(t.squad).toEqual(m.squad); });
  it("knows the team as it stood before the changes", () => { const b = { ...a, act: true, first: [top.move], was: { ...m.picked!.lineup, xi: m.picked!.lineup.xi.map((i) => (i === top.move.out ? top.move.in : i)), bench: m.picked!.lineup.bench.map((i) => (i === top.move.out ? top.move.in : i)) } }, old = untouched(b)!; expect(new Set([...old.xi, ...old.bench])).toEqual(new Set(m.squad.map((o) => o.id))); expect(worth(old, xp)).toBeCloseTo(old.xi.reduce((n, i) => n + xp(i), 0) + xp(old.captain)); });
});
describe("a transfer they already made on FPL", () => {
  const m = mgr({ free: 2 }), l = singles(s, m, "fplz", s.forecast.gws).options, move = l[l.length >> 1].move, cost = by.get(move.in)!.cost, sell = m.squad.find((o) => o.id === move.out)!.sell, after = addTransfer(m, move, s, "2026-12-29T13:00:00Z"), held = (x: Manager) => new Set(x.squad.map((o) => o.id));
  it("moves the squad, the money and the free transfers along", () => { expect(held(after).has(move.in)).toBe(true); expect(held(after).has(move.out)).toBe(false); expect(after).toMatchObject({ bank: m.bank + sell - cost, free: 1, made: 1 }); expect(after.recent![0]).toMatchObject({ ...move, gw: G }); expect(checkManager(after, by, s.rules)).toEqual([]); });
  it("starts the next advice from the new squad, with the new player in the old one's place", () => {
    const b = ask(after), sheet = untouched(b)!; expect(new Set([...sheet.xi, ...sheet.bench])).toEqual(held(after)); expect(sheet.xi.includes(move.in)).toBe(m.picked!.lineup.xi.includes(move.out)); expect(b.done).toBe(false);
    for (const x of b.first) { expect(x.out).not.toBe(move.in); expect(x.in).not.toBe(move.out); }
  });
  it("takes the newest one back, one at a time", () => { const o = singles(s, after, "fplz", s.forecast.gws).options.find((x) => x.move.out !== move.in)!.move, two = addTransfer(after, o, s, "2026-12-29T14:00:00Z"); expect(two).toMatchObject({ free: 0, made: 2 }); expect(dropTransfer(two)).toEqual(after); expect(dropTransfer(after)).toEqual({ ...m, recent: undefined, set: undefined }); expect(dropTransfer(m)).toEqual(m); });
  it("keeps a team they have already set, with the new player in it", () => { const a = ask(m), done = carryOut(m, a, s, "2026-12-29T13:00:00Z", "log-1"), out = done.set!.lineup.xi.find((i) => i !== a.first[0]?.in && i !== done.set!.lineup.captain)!, o = singles(s, done, "fplz", s.forecast.gws).options.find((x) => x.move.out === out)!.move, b = addTransfer(done, o, s, "2026-12-29T15:00:00Z"); expect(b.set!.lineup.xi).toContain(o.in); expect(b.set!.lineup.xi).not.toContain(o.out); expect(ask(b).was!.xi).toContain(o.in); expect(dropTransfer(b)).toEqual(done); });
});
describe("points so far", () => {
  const p = demoPicked(s), now = (x: Partial<Snapshot>): Snapshot => ({ ...s, ...x }), games = (f: (i: number) => object) => s.fixtures.map((g, i) => (g.gw === C ? { ...g, ...f(i) } : g));
  const pts = now({ players: s.players.map((q) => ({ ...q, x: { ...q.x, event_points: 3 } })) });
  it("shows no points before the first match", () => { const r = score({ ...pts, fixtures: games(() => ({ started: false, finished: false })) }, p); expect(r).toMatchObject({ state: "before", total: 0, on: 0, left: 11 }); expect([...r.points.values()].every((x) => x == null)).toBe(true); });
  it("counts the captain twice and says who is playing and who is left while matches are on", () => {
    const team = by.get(p.lineup.captain)!.team, r = score({ ...pts, fixtures: s.fixtures.map((g) => (g.gw === C ? { ...g, started: g.home === team || g.away === team, finished: false } : g)) }, p);
    expect(r.state).toBe("playing"); expect(r.points.get(p.lineup.captain)).toBe(6); const rival = s.fixtures.find((g) => g.gw === C && (g.home === team || g.away === team))!, on = p.lineup.xi.filter((i) => [rival.home, rival.away].includes(by.get(i)!.team)).length; expect(r.on).toBe(on); expect(r.left).toBe(11 - on); expect(r.total).toBe(p.lineup.xi.reduce((a, i) => a + (r.points.get(i) ?? 0), 0));
  });
  it("adds automatic substitutions once the official minutes are known", () => {
    const x = { ...pts, fixtures: games(() => ({ started: true, finished: true })) }, out = p.lineup.xi.find((i) => by.get(i)!.pos === 1)!, sub = p.lineup.bench.find((i) => by.get(i)!.pos === 1)!, all = Object.fromEntries([...p.lineup.xi, ...p.lineup.bench].map((i) => [i, { pts: i === out ? 0 : i === sub ? 9 : 3, min: i === out ? 0 : 90 }]));
    expect(score(x, p, all)).toMatchObject({ state: "done", on: 0, left: 0, total: 9 + 10 * 3 + 3 }); expect(score(x, { ...p, boost: true }).total).toBe(16 * 3);
  });
});
describe("checking one player", () => {
  const m = mgr(), own = new Set(m.squad.map((o) => o.id)), look = (id: number, x: Partial<Manager> = {}) => work(s, "check", { m: { ...m, ...x }, id });
  it("finds the best swap that involves him, whether he is owned or not", () => {
    const mine = m.squad[7].id, a = look(mine); expect(a.owned).toBe(true); expect(a.option!.move.out).toBe(mine);
    const l = singles(s, m, "fplz", s.forecast.gws).options, other = l[l.length >> 1].move.in, b = look(other); expect(b.owned).toBe(false); expect(b.option!.move.in).toBe(other); expect(b.option!.net).toBe(Math.max(...l.filter((o) => o.move.in === other).map((o) => o.net))); expect(b.better).toBeGreaterThanOrEqual(0); expect(b.better).toBeLessThanOrEqual(1);
  });
  it("says why there is none", () => {
    const dear = [...s.players].filter((p) => !own.has(p.id) && p.eligible).sort((a, b) => b.cost - a.cost)[0], poor = m.squad.map((o) => ({ ...o, sell: 40 })); expect(look(dear.id, { squad: poor, bank: 0 })).toMatchObject({ option: null, why: expect.stringMatching(/^£\d+\.\dm more than you can spend\.$/) });
    expect(look(m.squad[7].id, { locks: [m.squad[7].id] }).why).toBe("You asked to keep him."); expect(look(dear.id, { bank: 900, recent: [{ out: dear.id, in: m.squad[3].id, gw: G - 1, time: "" }] }).why).toBe(`You sold him for Gameweek ${G - 1}.`);
  });
});
describe("sums beside the page", () => {
  const m = mgr();
  it("give the same answer as the page would", () => { const a = work(s, "answer", { m, now: NOW }), b = ask(m); if ("blocked" in a) throw new Error("blocked"); expect(a.lineup).toEqual(b.lineup); expect(a.first).toEqual(b.first); expect(a.advice.top).toEqual(b.advice.top); expect(a.advice.options).toEqual([]); });
  it("judge one swap over 1, 3 and 5 gameweeks", () => { const move = ask(m).advice.top!.move, r = work(s, "over", { m, now: NOW, move }); expect(r.map((x) => x.weeks)).toEqual([1, 3, 5]); expect(r[2].gain).toBeCloseTo(work(s, "try", { m, now: NOW, move }).top!.net); });
});
