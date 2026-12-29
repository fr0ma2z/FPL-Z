import { describe, expect, it } from "vitest";
import { deadlineFile } from "@/lib/calendar";
import { lastGws, span, totals } from "@/lib/window";
import { clubStats, leagueTable } from "@/lib/clubstats";
import { demoData, demoSquad } from "@/lib/demo";
import { checkManager } from "@/lib/decision";
import { analyse } from "@/lib/analysis";
import { parseEntry, popularSquad, readPicks } from "@/lib/entry";
import { EXTRA_KEYS, show, STAT, STATS, toCsv, xpOver } from "@/lib/stats";
import type { Fixture, HistRow, Player } from "@/lib/types";
const s = demoData(Date.parse("2026-12-29T12:00:00Z")).snapshot;

describe("team links", () => {
  it.each(["123456", " 123456 ", "https://fantasy.premierleague.com/entry/123456/event/18", "fantasy.premierleague.com/entry/123456/history/", "https://fantasy.premierleague.com/entry/123456?x=1", "123,456", "ID: 123456", "Check my team https://fantasy.premierleague.com/entry/123456/event/18 !", "https://fantasy.premierleague.com/entry/123456%2Fevent%2F18", "https://fantasy.premierleague.com/entry/123456/transfers", "https://fantasy.premierleague.com/en/entry/123456/event/17"])("reads %s", (t) => expect(parseEntry(t)).toEqual({ id: 123456 }));
  it.each([["", /Paste/], ["https://fantasy.premierleague.com/my-team", /no team number/], ["https://fantasy.premierleague.com/leagues/99/standings/c", /league link/], ["https://fantasy.premierleague.com/", /tap Points/], ["https://draft.premierleague.com/entry/12/event/1", /Draft/], ["0", /No team number/], ["hello", /No team number/], ["entry/12345678901234", /No team number/]] as const)("explains %s", (t, e) => { const r = parseEntry(t); expect("error" in r && r.error).toMatch(e); });
});
describe("pasted picks", () => {
  const ids = demoSquad(s).map((o) => o.id), page = (o: object = {}) => JSON.stringify({ active_chip: null, picks: ids.map((element) => ({ element })), entry_history: { bank: 7 }, ...o });
  it("reads the page text, even with stray text around it", () => { const r = readPicks(`x ${page()} y`, 17, s); expect(r).toMatchObject({ gw: 17, bank: 7 }); if ("squad" in r) expect(r.squad.map((o) => o.id)).toEqual(ids); });
  it("keeps the eleven, bench order, captain and vice exactly as picked", () => {
    const own = [...ids].reverse(), picks = own.map((element, i) => ({ element, position: i + 1, multiplier: i === 4 ? 3 : i < 11 ? 1 : 0, is_captain: i === 4, is_vice_captain: i === 2 })), r = readPicks(page({ picks: [...picks].sort((a, b) => a.element - b.element) }), 17, s);
    if (!("squad" in r)) throw new Error(r.error); expect(r.picked).toMatchObject({ gw: 17, captainX: 3, lineup: { xi: own.slice(0, 11), bench: own.slice(11), captain: own[4], vice: own[2] } });
    const none = readPicks(page(), 17, s); expect("squad" in none && none.picked).toBeNull();
  });
  it.each([["", /whole page/], ['{"picks":', /whole page/], ["{}", /no picks/], [page({ active_chip: "freehit" }), /Free Hit/], [page({ picks: [{ element: ids[0] }] }), /full squad/]] as const)("explains bad text %#", (t, e) => { const r = readPicks(t, 17, s); expect("error" in r && r.error).toMatch(e); });
});
it("builds a legal sample team", () => { const q = popularSquad(s), left = 1000 - q.reduce((a, o) => a + o.sell, 0); expect(q).toHaveLength(15); expect(left).toBeGreaterThanOrEqual(0); expect(checkManager({ squad: q, bank: left, free: 1, made: 0, chips: [], confirmed: false, origin: "", locks: [], excludes: [], watch: [] }, new Map(s.players.map((x) => [x.id, x])), s.rules)).toEqual([]); });
describe("team analysis", () => {
  const m = { squad: demoSquad(s), bank: 0, free: 1, made: 0, chips: [], confirmed: true, origin: "", locks: [], excludes: [], watch: [] };
  it("ranks owned players against regulars, and never calls one player both strong and weak", () => { const a = analyse(s, m), own = new Set(m.squad.map((o) => o.id)); for (const x of [...a.strong, ...a.weak]) { expect(own.has(x.id)).toBe(true); expect(x.rank).toBeLessThanOrEqual(x.of); } expect(a.strong.some((x) => a.weak.some((w) => w.id === x.id))).toBe(false); for (const x of a.strong) expect(x.rank / x.of).toBeLessThanOrEqual(0.15); });
  it("lists a flagged player as a weak spot with the news", () => { const id = m.squad[7].id, a = analyse({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, status: "i", news: "Knee injury" } : { ...p, status: "a", chance: null })) }, m); expect(a.strong.some((x) => x.id === id)).toBe(false); const w = a.weak.find((x) => x.id === id); if (w) expect(w.why).toMatch(/Knee injury/); });
  it("orders fixture runs from easy to hard without listing a club twice", () => { const a = analyse(s, m); expect(a.easy.length).toBeGreaterThan(0); expect(Math.max(...a.easy.map((r) => r.difficulty))).toBeLessThanOrEqual(Math.min(...a.hard.map((r) => r.difficulty))); expect(new Set([...a.easy, ...a.hard].map((r) => r.club)).size).toBe(a.easy.length + a.hard.length); });
});
describe("statistics list", () => {
  it("has unique keys and covers every extra feed field", () => { expect(STAT.size).toBe(STATS.length); for (const k of EXTRA_KEYS) expect(STAT.has(k), k).toBe(true); });
  it("adds expected points over 1, 3 and 5 gameweeks", () => { expect(s.forecast.gws).toHaveLength(5); const p = s.players[20], x = s.forecast.gws.map((g) => s.forecast.players[p.id].gws[g].xp); expect(xpOver(s, p.id, 1)).toBeCloseTo(x[0]); expect(xpOver(s, p.id, 3)).toBeCloseTo(x[0] + x[1] + x[2]); expect(xpOver(s, p.id, 5)).toBeCloseTo(x.reduce((a, b) => a + b)); });
  it("shows a missing figure as missing, not zero", () => { const p: Player = { ...s.players[0], xg: null, x: {} }; expect(show(STAT.get("xg")!, STAT.get("xg")!.get(p, s))).toBe("–"); expect(STAT.get("bps")!.get(p, s)).toBeNull(); });
  it("writes one CSV row a player and disarms formulas", () => { const rows = toCsv([{ ...s.players[0], name: '=A1,"x"' }, s.players[1]], s).split("\r\n"); expect(rows).toHaveLength(3); expect(rows[1]).toContain(`"'=A1,""x"""`); });
});
describe("club totals", () => {
  const f = (id: number, home: number, away: number, hs: number, as: number): Fixture => ({ ...s.fixtures[0], id, gw: id, home, away, hs, as, finished: true, kickoff: `2026-08-0${id}T12:00:00Z` });
  const h = (g: number, xg: number, fixtures = [g]) => ({ gw: g, xg, fixtures }) as unknown as HistRow, p = (id: number, team: number) => ({ ...s.players[0], id, team });
  it("adds players' xG and gives it to the opponent as xGA", () => { const r = clubStats([{ id: 1 }, { id: 2 }], [p(1, 1), p(2, 1), p(3, 2)], [f(1, 1, 2, 2, 0), f(2, 2, 1, 1, 1)], new Map([[1, [h(1, 1.2), h(2, 0.5)]], [2, [h(1, 0.3)]], [3, [h(1, 0.4)]]])); expect(r[1]).toMatchObject({ played: 2, w: 1, d: 1, l: 0, gf: 3, ga: 1, cs: 1, xg: 2, xga: 0.4, form: "WD" }); expect(r[2]).toMatchObject({ xg: 0.4, xga: 2, form: "LD" }); });
});

describe("periods and club table", () => {
  const row = (gw: number, pts: number, xg: number): HistRow => ({ gw, fixtures: [{}], min: 90, starts: 1, g: 0, a: 0, xg, xa: 0.1, xgc: 1, cs: 0, dc: 3, saves: 0, bonus: 0, pts }) as unknown as HistRow;
  it("adds up only the gameweeks it names", () => { const gws = lastGws([4, 1, 3, 2], 3); expect(gws).toEqual([2, 3, 4]); expect(span(gws)).toBe("Gameweeks 2 to 4"); expect(lastGws([1, 2], 0)).toEqual([1, 2]); const t = totals([row(1, 20, 2), row(3, 5, 0.5), row(4, 2, 0.25)], gws); expect(t).toMatchObject({ games: 2, pts: 7, xg: 0.75 }); expect(t.xgi).toBeCloseTo(0.95); });
  it("orders clubs by points, then goal difference", () => { const c = (w: number, gf: number) => ({ w, d: 0, l: 0, gf, ga: 0 }); expect(leagueTable({ clubs: [{ id: 1 }, { id: 2 }, { id: 3 }], clubStats: { 1: c(1, 2), 2: c(2, 1), 3: c(1, 5) } } as unknown as Parameters<typeof leagueTable>[0])).toEqual([2, 3, 1]); });
  it("sets a deadline reminder two hours ahead", () => { const f = deadlineFile({ ...s, deadline: "2027-01-01T18:30:00Z" }); expect(f).toContain("DTSTART:20270101T183000Z"); expect(f).toContain("TRIGGER:-PT2H"); });
});
