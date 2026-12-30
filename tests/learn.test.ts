import { describe, expect, it } from "vitest";
import { demoData } from "@/lib/demo";
import { learn, memory, startRows, startWeights, totals } from "@/lib/learn";
import { forecast, params, type ModelInput } from "@/lib/model";
import { underway } from "@/lib/normalize";
import { moved, replay } from "@/lib/replay";
import type { Fixture, HistRow, Player } from "@/lib/types";

const { snapshot: s, history } = demoData(Date.parse("2026-12-29T12:00:00Z")), done = s.events.filter((e) => e.finished).map((e) => e.id), last = done[done.length - 1], next = s.nextGw!;
const near = (a: unknown, b: unknown, path = ""): void => { if (typeof b === "number") expect(a as number, path).toBeCloseTo(b, 3); else if (b && typeof b === "object") for (const [k, v] of Object.entries(b)) near((a as Record<string, unknown>)[k], v, `${path}/${k}`); };
const copy = (h: Map<number, HistRow[]>, f: (r: HistRow) => HistRow) => new Map([...h].map(([k, v]) => [k, v.map(f)]));
const input = { players: s.players, history, fixtures: s.fixtures, rules: s.rules, params, memory };

describe("learning by itself", () => {
  it("starts from exactly what two full seasons taught it", () => { const P = learn(params, memory, s.players, new Map(), [], next); near(P, { ...params, version: undefined }); expect(memory.seasons).toEqual(["2024-25", "2025-26"]); expect(memory.games).toBeGreaterThan(20_000); });
  it("adds up the season so far and nothing from the gameweek it is forecasting", () => {
    const t = totals(s.players, history, s.fixtures, next), all = [...history.values()].flat().filter((r) => r.min > 0);
    expect(t.assists[0]).toBe([...history.values()].flat().reduce((a, r) => a + r.a, 0)); expect([1, 2, 3, 4].reduce((a, p) => a + t.rates.xg[p][0], 0)).toBeCloseTo(all.reduce((a, r) => a + r.min / 90, 0), 6);
    expect(totals(s.players, history, s.fixtures, 1).p60[1]).toBe(0); expect(t.goals[2]).toBe(s.fixtures.filter((f) => f.finished).length);
  });
  it("moves towards new evidence", () => {
    const many = copy(history, (r) => ({ ...r, bonus: r.min ? 3 : 0 })), before = learn(params, memory, s.players, history, s.fixtures, next), after = learn(params, memory, s.players, many, s.fixtures, next);
    for (const p of [2, 3, 4]) expect(after.priors.bonus[p].base).toBeGreaterThan(before.priors.bonus[p].base);
    // Everybody starting every week should raise the start chance, and nobody starting should lower it.
    const rows = startRows(s.players, history, next, params), at = (y: number) => startWeights(memory.start, Array.from({ length: 20 }, () => rows).flat().map((r) => ({ ...r, y }))).w, score = (w: number[]) => rows.reduce((a, r) => a + r.x.reduce((q, v, i) => q + v * w[i], 0), 0);
    expect(score(at(1))).toBeGreaterThan(score(memory.start.w)); expect(score(at(0))).toBeLessThan(score(memory.start.w)); expect(startWeights(memory.start, []).w).toEqual(memory.start.w);
  });
  it("cannot see a later result, however wild it is", () => {
    const gw = last, wild = copy(history, (r) => (r.gw >= gw ? { ...r, pts: 40, g: 5, xg: 6, min: 90, starts: 1 } : r)), fx = s.fixtures.map((f): Fixture => (f.gw != null && f.gw >= gw ? { ...f, finished: true, hs: 9, as: 0 } : f));
    const one = (h: Map<number, HistRow[]>, f: Fixture[]) => { const i: ModelInput = { players: s.players, history: h, fixtures: f, gws: [gw], deadlines: {}, rules: s.rules }; return forecast(i, learn(params, memory, s.players, h, f, gw)).players; };
    const a = one(history, s.fixtures), b = one(wild, fx); for (const p of s.players) expect(b[p.id].gws[gw].xp).toBeCloseTo(a[p.id].gws[gw].xp, 9);
  });
});
describe("checking itself", () => {
  it("scores every finished gameweek from the fourth, against recent form", () => {
    const w = replay(input, done); expect(w.map((x) => x.gw)).toEqual(done.filter((g) => g >= 4)); for (const x of w) { expect(x.players).toBeGreaterThan(20); for (const k of ["miss", "form", "stopped"] as const) { expect(x[k]).toBeGreaterThan(0); expect(x[k]).toBeLessThan(10); } }
    // The first checked gameweek has had no time to learn more than the one that stopped.
    expect(w[0].miss).toBeCloseTo(w[0].stopped, 9);
  });
  it("uses the price on opening day, because today's price already knows the results", () => { const dear = s.players.map((p): Player => ({ ...p, cost: p.cost + 20, costStart: (p.costStart ?? 0) + 20 })); expect(replay({ ...input, players: dear }, done)).toEqual(replay(input, done)); });
  it("shows what the newest matches changed", () => {
    const m = moved(input, last, next), p = s.players.find((x) => m[x.id] && (history.get(x.id) ?? []).some((r) => r.gw === last && r.starts))!; expect(Object.keys(m).length).toBeGreaterThan(20);
    const star = new Map(history); star.set(p.id, history.get(p.id)!.map((r) => (r.gw === last ? { ...r, xg: r.xg + 3 } : r))); expect(moved({ ...input, history: star }, last, next)[p.id][1]).toBeGreaterThan(m[p.id][1]); expect(moved({ ...input, history: star }, last, next)[p.id][0]).toBe(m[p.id][0]);
  });
  it("counts the gameweek being played only once a match is over", () => {
    const e = [{ id: 7, name: "", deadline: null, isNext: false, isCurrent: true, finished: false, dataChecked: false }], f = (finished: boolean): Fixture[] => [{ ...s.fixtures[0], id: 1, gw: 7, finished }, { ...s.fixtures[0], id: 2, gw: 7, finished: false }];
    expect(underway(e, f(false))).toBeNull(); expect(underway(e, f(true))).toEqual({ gw: 7, done: 1, of: 2 }); expect(underway([{ ...e[0], finished: true }], f(true))).toBeNull();
  });
});
