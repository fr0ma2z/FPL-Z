import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchEurope, mapped, readPages, stageOf, type Call } from "@/lib/europe";
import { Bootstrap, Live } from "@/lib/fpl-schema";
import { delta } from "@/lib/movement";
import { readRules, toHistory, toPlayers } from "@/lib/normalize";
import { bestXi } from "@/lib/lineup";
import { review, type LogEntry } from "@/lib/review";
import { DEFAULT_RULES } from "@/lib/rules";
import type { Fixture, Pos } from "@/lib/types";
import { cached, clearCache, getJson } from "@/server/http";

const el = (o = {}) => ({ id: 1, code: 10, web_name: "Test", team: 1, element_type: 3, now_cost: 55, status: "a", ...o });
const boot = (elements = [el()], more = {}) => ({ events: [{ id: 1, name: "GW1", deadline_time: "2026-08-21T17:30:00Z", is_next: true, is_current: false, finished: false }], teams: [{ id: 1, code: 3, name: "A", short_name: "A" }, { id: 2, code: 4, name: "B", short_name: "B" }], element_types: [], elements, ...more });
describe("FPL feed", () => {
  it("keeps missing values missing and parses numeric strings", () => { const p = toPlayers(Bootstrap.parse(boot([el({ ep_next: "4.5", chance_of_playing_next_round: null })])))[0]; expect(p.epNext).toBe(4.5); expect(p.chance).toBeNull(); expect(p.owned).toBeNull(); expect(p.xg).toBeNull(); });
  it("rejects a feed without prices or with a fractional price", () => { expect(Bootstrap.safeParse(boot([el({ now_cost: undefined })])).success).toBe(false); expect(Bootstrap.safeParse(boot([el({ now_cost: 5.5 })])).success).toBe(false); expect(Bootstrap.safeParse(boot([])).success).toBe(false); });
  it("separates two players with the same name by ID", () => expect(toPlayers(Bootstrap.parse(boot([el(), el({ id: 2, code: 11, team: 2 })]))).map((p) => p.team)).toEqual([1, 2]));
  it("marks removed or blocked players as not buyable", () => { const p = toPlayers(Bootstrap.parse(boot([el({ removed: true }), el({ id: 2, can_select: false }), el({ id: 3 })]))); expect(p.map((x) => x.eligible)).toEqual([false, false, true]); });
  it("reads rules from the feed and falls back when they are absent", () => { const r = readRules(Bootstrap.parse(boot([el()], { game_config: { scoring: { goals_scored: { MID: 6 } } }, game_settings: { squad_team_limit: 4, max_extra_free_transfers: 4 } }))); expect(r.scoring.goal[3]).toBe(6); expect(r.scoring.goal[2]).toBe(6); expect(r.clubLimit).toBe(4); expect(r.maxFree).toBe(5); expect(r.source).toBe("feed"); expect(readRules(Bootstrap.parse(boot())).source).toBe("default"); });
  it("does not multiply gameweek totals in a double, and drops empty weeks at a former club", () => {
    const f = (id: number, home: number, away: number): Fixture => ({ id, gw: 1, home, away, hs: 1, as: 0, kickoff: null, provisional: false, started: true, finished: true, fdrHome: 3, fdrAway: 3 }), stats = { minutes: 180, goals_scored: 2, assists: 0, clean_sheets: 2, goals_conceded: 0, saves: 0, bonus: 0, yellow_cards: 0, total_points: 18, starts: 2 };
    const live = Live.parse({ elements: [{ id: 1, stats, explain: [{ fixture: 1 }, { fixture: 2 }] }, { id: 2, stats: { ...stats, minutes: 0, total_points: 0 }, explain: [{ fixture: 3 }] }] }), ps = toPlayers(Bootstrap.parse(boot([el(), el({ id: 2 })]))), h = toHistory([{ gw: 1, live }], ps, [f(1, 1, 2), f(2, 2, 1), f(3, 2, 5)]);
    expect(h.get(1)![0]).toMatchObject({ min: 180, pts: 18, fixtures: [1, 2] }); expect(h.has(2)).toBe(false);
  });
  it("learns from a match that is over while the rest of the gameweek waits", () => {
    const f = (id: number, home: number, away: number, finished: boolean): Fixture => ({ id, gw: 1, home, away, hs: finished ? 1 : null, as: finished ? 0 : null, kickoff: null, provisional: false, started: finished, finished, fdrHome: 3, fdrAway: 3 });
    const one = (id: number, fixture: number) => ({ id, stats: { minutes: 90, goals_scored: 0, assists: 0, clean_sheets: 0, goals_conceded: 0, saves: 0, bonus: 0, yellow_cards: 0, total_points: 2 }, explain: [{ fixture }] }), live = Live.parse({ elements: [one(1, 1), one(2, 2)] });
    const ps = toPlayers(Bootstrap.parse(boot([el({ id: 1, team: 1 }), el({ id: 2, code: 2, team: 2 })]))), h = toHistory([{ gw: 1, live }], ps, [f(1, 1, 3, true), f(2, 2, 4, false)]);
    expect(h.get(1)).toHaveLength(1); expect(h.get(2)).toBeUndefined();
  });
});
describe("upstream fetching", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); clearCache(); });
  const res = (status: number, body: unknown = {}, headers = {}) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers });
  it("retries a temporary failure but never a refusal", async () => { const f = vi.fn().mockResolvedValueOnce(res(503)).mockResolvedValueOnce(res(200, { ok: 1 })); vi.stubGlobal("fetch", f); expect(await getJson("https://x.test")).toEqual({ ok: 1 }); expect(f).toHaveBeenCalledTimes(2); const g = vi.fn().mockResolvedValue(res(403)); vi.stubGlobal("fetch", g); await expect(getJson("https://x.test")).rejects.toThrow(/refused/); expect(g).toHaveBeenCalledTimes(1); });
  it("gives up rather than ignore a long Retry-After, and rejects malformed data", async () => { const f = vi.fn().mockResolvedValue(res(429, {}, { "retry-after": "120" })); vi.stubGlobal("fetch", f); await expect(getJson("https://x.test")).rejects.toThrow(/429/); expect(f).toHaveBeenCalledTimes(1); vi.stubGlobal("fetch", vi.fn().mockResolvedValue(res(200, "<html>"))); await expect(getJson("https://x.test")).rejects.toThrow(/not valid/); });
  it("shares one request, then serves the last good copy as stale", async () => { vi.useFakeTimers(); const load = vi.fn(async () => 1); await Promise.all([cached("k", 1000, load), cached("k", 1000, load)]); expect(load).toHaveBeenCalledTimes(1); vi.advanceTimersByTime(2000); const r = await cached("k", 1000, async () => { throw new Error("down"); }); expect(r).toMatchObject({ data: 1, stale: true, error: "down" }); await expect(cached("new", 1000, async () => { throw new Error("down"); })).rejects.toThrow("down"); });
});
describe("transfer movement", () => {
  const H = 3_600_000, at = (h: number, i: number, event = 5) => ({ at: h * H, event, in: i, out: 10, cost: 50 });
  it("measures between aligned snapshots", () => expect(delta([at(0, 100), at(5, 150), at(6, 180)], 1)).toMatchObject({ in: 30, minutes: 60 }));
  it("refuses gaps, resets and a new gameweek", () => { expect(delta([at(0, 100), at(6, 180)], 1)).toBeNull(); expect(delta([at(5, 200), at(6, 20)], 1)).toBeNull(); expect(delta([at(5, 100, 4), at(6, 180, 5)], 1)).toBeNull(); expect(delta([at(6, 1)], 1)).toBeNull(); });
});
describe("European provider", () => {
  const comp = (id: number, name: string, country: string, players = true) => ({ league: { id, name }, country: { name: country }, seasons: [{ year: 2026, coverage: { fixtures: { statistics_players: players } } }] });
  const fix = (id: number, league: number, home: number, away: number, short = "FT", g: [number | null, number | null] = [2, 0], round = "League Stage - 6") => ({ fixture: { id, date: "2026-12-10T20:00:00Z", status: { short } }, league: { id: league, season: 2026, round }, teams: { home: { id: home, name: `T${home}` }, away: { id: away, name: `T${away}` } }, goals: { home: g[0], away: g[1] } });
  const make = (over: Partial<Record<string, unknown[]>> = {}): Call => async (route, p) => (over[`${route}:${p.league ?? p.fixture ?? ""}`] ?? over[route] ?? ({ leagues: [comp(39, "Premier League", "England"), comp(2, "UEFA Champions League", "World"), comp(3, "UEFA Europa League", "World", false), comp(7, "Premier League", "Wales")], teams: Array.from({ length: 20 }, (_, i) => ({ team: { id: i + 1, name: `T${i + 1}` } })), fixtures: [], "fixtures/players": [{ team: { id: 1 }, players: [{ player: { id: 9, name: "X" }, statistics: [{ games: { minutes: 120, substitute: false }, goals: { total: null, assists: 1 } }] }] }] } as Record<string, unknown[]>)[route]) as unknown[];
  it("finds clubs, stages, extra time and minutes, and says what is missing", async () => { const d = await fetchEurope(2026, make({ "fixtures:2": [fix(100, 2, 1, 99, "AET"), fix(101, 2, 99, 1, "NS", [null, null], "Round of 16"), fix(100, 2, 1, 99, "AET")] }), Date.parse("2026-12-12")); expect(d.clubs).toHaveLength(1); const c = d.clubs[0]; expect(c).toMatchObject({ w: 1, cs: 1, comp: "UCL" }); expect(c.matches).toHaveLength(2); expect(c.matches[0]).toMatchObject({ extraTime: true, stage: "league phase" }); expect(c.matches[0].players![0]).toMatchObject({ min: 120, started: true, g: null }); expect(c.matches[1]).toMatchObject({ stage: "knockout", state: "upcoming" }); expect(d.notes.join()).toMatch(/Europa League/); });
  it("fails on incomplete or mixed data", async () => { await expect(fetchEurope(2026, make({ teams: [] }), 0)).rejects.toThrow(/not 20/); await expect(fetchEurope(2026, make({ leagues: [] }), 0)).rejects.toThrow(/does not cover/); await expect(fetchEurope(2026, make({ "fixtures:2": [fix(1, 3, 1, 99)] }), 0)).rejects.toThrow(/mixed up/); });
  it("reads every page and catches errors hidden in a 200 answer", async () => { expect(await readPages(async (p) => ({ errors: [], paging: { current: p, total: 3 }, response: [p] }))).toEqual([1, 2, 3]); await expect(readPages(async () => ({ errors: { token: "Quota reached" }, response: [] }))).rejects.toThrow(/Quota/); });
  it("names stages", () => { expect(stageOf("3rd Qualifying Round")).toBe("qualifying"); expect(stageOf("Knockout Round Play-offs")).toBe("knockout"); expect(stageOf("Play-offs")).toBe("qualifying"); expect(stageOf("Semi-finals")).toBe("knockout"); });
  it("only uses reviewed mappings valid on the day", () => { const r = { season: "2026/27", provider: "api-football", kind: "player" as const, providerId: 9, fplCode: 55, reviewed: true, to: "2026-12-31" }, q = { season: "2026/27", provider: "api-football", kind: "player" as const, providerId: 9, date: "2026-12-10" }; expect(mapped([r], q)).toBe(55); expect(mapped([{ ...r, reviewed: false }], q)).toBeNull(); expect(mapped([r], { ...q, date: "2027-01-02" })).toBeNull(); expect(mapped([r, { ...r, fplCode: 56 }], q)).toBeNull(); });
});
describe("decision review", () => {
  const sq = ([1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4] as Pos[]).map((pos, i) => ({ id: i + 1, pos, xp: 5 - i * 0.1 })), hold = bestXi(sq, DEFAULT_RULES), plan = bestXi(sq.map((x) => (x.id === 8 ? { ...x, id: 20 } : x)), DEFAULT_RULES), e: LogEntry = { id: "a", savedAt: "", gw: 1, verdict: "move", headline: "", out: "", in: "", hit: 4, forecastNet: 1, source: "", hold, plan };
  const pts = Object.fromEntries([...sq.map((x) => [x.id, { pts: 2, min: 90 }]), [20, { pts: 9, min: 90 }]]);
  it("charges the paid transfer and judges each verdict", () => { expect(review(e, pts, DEFAULT_RULES)).toMatchObject({ diff: 3, right: true }); expect(review({ ...e, verdict: "hold" }, pts, DEFAULT_RULES)!.right).toBe(false); expect(review({ ...e, plan: null }, pts, DEFAULT_RULES)).toBeNull(); });
});
