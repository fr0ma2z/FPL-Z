import { describe, expect, it } from "vitest";
import { demoData } from "@/lib/demo";
import { demoFiles } from "@/lib/demo-detail";
import { claim, clubOf, detailOf, readFiles, type Files, type WeekFiles } from "@/lib/detail";
import type { Player, Pos } from "@/lib/types";

const clubs = new Map([[3, 1], [14, 2], [8, 3]]), P = "player_id,match_id,minutes_played,goals,total_shots,xg,touches_opposition_box,chances_created,final_third_passes,accurate_crosses,dribbled_past,duels_won,duels_lost,aerial_duels_won,aerial_duels_won_percent,goals_prevented,high_claim,top_speed,distance_covered,number_of_sprints", S = "match_id,minute,added_time,is_home,player_id,outcome,situation,body_part,xg,start_x,start_y", M = "match_id,home_team,away_team,finished";
const file = (head: string, rows: string[]) => `${[head, ...rows].join("\n")}\n`;
const man = (id: number, team: number, pos: Pos, minutes: number, x: Record<string, number> = {}) => ({ id, team, pos, minutes, x }) as unknown as Player;
const stat = (id: number, goals: number, shots: number | "", xg: number | "", rest = "4,1,6,,1,3,3,,,,,33.1,9000,10") => `${id},a,90,${goals},${shots},${xg},${rest}`;
const week = (players: string[], shots: string[], gw = 1, matches = ["a,3.0,14.0,True"]): WeekFiles => ({ gw, matches: file(M, matches), players: file(P, players), shots: file(S, shots) });
const of = (f: Files, id: number) => f.shots.filter((x) => x.who === id);
const men = [man(10, 1, 4, 90), man(11, 1, 3, 90), man(20, 2, 2, 90)];

describe("match details", () => {
  it("puts a shot in metres, for the club he shot against", () => {
    const f = readFiles([week([stat(10, 1, 1, 0.4)], ["a,45,2.0,True,10.0,goal,penalty,right-foot,0.4,10,50"])], men, clubs);
    expect(f.shots).toEqual([{ gw: 1, by: 1, who: 10, foe: 2, home: true, at: "45+2", deep: 10.5, wide: 34, xg: 0.4, end: "goal", how: "pen", with: "right" }]);
  });
  it("leaves out matches that are not over, and players and shots nobody can name", () => {
    const f = readFiles([week([stat(10, 0, 1, 0.1)], ["a,5,,True,10.0,miss,regular,head,0.1,10,50"], 1, ["a,3.0,14.0,False"]), week([stat(10, 0, "", ""), stat(999, 0, 1, 0.2)], ["a,5,,True,999.0,miss,regular,head,0.2,10,50"], 2)], men, clubs);
    expect(f.shots).toHaveLength(1); expect(f.shots[0].who).toBeNull(); expect(f.sums.get(10)).toMatchObject({ shots: 0, goals: 0 }); expect(f.sums.has(999)).toBe(false);
  });
  it("never puts an own goal on the scorer's map", () => {
    const f = readFiles([week([stat(20, 0, "", ""), stat(10, 0, 1, 0.1)], ["a,30,,True,20.0,goal,regular,other,0.9,2,50", "a,31,,True,10.0,save,regular,head,0.1,9,50"])], men, clubs); expect(of(f, 20)).toHaveLength(0); expect(of(f, 10)).toHaveLength(1);
  });
  it("gives a nameless shot to the only player who still misses one", () => {
    const f = readFiles([week([stat(10, 0, 2, 0.3), stat(11, 0, 1, 0.05)], ["a,5,,True,10.0,miss,regular,head,0.1,10,50", "a,6,,True,11.0,miss,regular,head,0.05,20,50", "a,70,,True,,save,corner,head,0.2,8,40"])], men, clubs); expect(of(f, 10).map((x) => x.at)).toEqual(["5", "70"]); expect(of(f, 11)).toHaveLength(1);
  });
  it("tells how many shots have no known place", () => {
    const f = readFiles([week([stat(10, 0, 2, 0.3), stat(11, 0, 2, 0.3)], ["a,5,,True,,miss,regular,head,0.1,10,50"])], men, clubs), d = detailOf(men[0], men, f); expect(d.shots).toHaveLength(0); expect(d.all).toEqual({ shots: 2, goals: 0 });
  });
});
describe("shots without a name", () => {
  const s = (xg: number, goal = false) => ({ xg, goal });
  it("splits them by expected goals when only one split fits", () => expect(claim([s(0.4), s(0.05), s(0.1)], [{ id: 1, n: 1, xg: 0.4, goals: 0 }, { id: 2, n: 2, xg: 0.15, goals: 0 }])).toEqual([1, 2, 2]));
  it("uses who scored", () => expect(claim([s(0.2, true), s(0.2)], [{ id: 1, n: 1, xg: 0.2, goals: 0 }, { id: 2, n: 1, xg: 0.2, goals: 1 }])).toEqual([2, 1]));
  it("stays silent when two splits fit equally well", () => expect(claim([s(0.1), s(0.1)], [{ id: 1, n: 1, xg: 0.1, goals: 0 }, { id: 2, n: 1, xg: 0.1, goals: 0 }])).toEqual([null, null]));
  it("stays silent when the totals do not add up", () => { expect(claim([s(0.1)], [{ id: 1, n: 1, xg: 0.1, goals: 0 }, { id: 2, n: 1, xg: 0.3, goals: 0 }])).toEqual([null]); expect(claim([s(0.1)], [])).toEqual([null]); expect(claim([s(0.1), s(0.2)], [{ id: 1, n: 1, xg: 0.9, goals: 0 }, { id: 2, n: 1, xg: 0.9, goals: 0 }])).toEqual([null, null]); });
});
describe("figures per 90 minutes", () => {
  const field = [man(1, 1, 3, 900, { tackles: 30, expected_goals_per_90: 0.4 }), man(2, 1, 3, 900, { tackles: 10, expected_goals_per_90: 0.2 }), man(3, 2, 3, 200, { tackles: 40, expected_goals_per_90: 0.9 }), man(4, 2, 2, 900, { tackles: 90 })];
  it("ranks him among his position, and only with enough minutes", () => { expect(detailOf(field[1], field, null)).toMatchObject({ weeks: null, of: 2, rates: { tackles: { v: 1, rank: 2 }, xg: { v: 0.2, rank: 2 } } }); expect(detailOf(field[2], field, null).rates.xg).toEqual({ v: 0.9, rank: null }); });
  it("counts the lowest as the best where less is better", () => { const f = readFiles([week([stat(1, 0, "", "", "4,1,6,,0,,,,,,,,,"), stat(2, 0, "", "", "4,1,6,,3,,,,,,,,,")], [])], field, clubs), low = detailOf(field[0], field, f).rates; expect(low.beaten).toEqual({ v: 0, rank: 1 }); expect(detailOf(field[1], field, f).rates.beaten).toEqual({ v: 3, rank: 2 }); });
  it("keeps what nobody measured missing, and gives no place to a zero", () => { const f = readFiles([week([stat(1, 0, "", "", "0,,,,,,,,,,,,,")], [])], field, clubs), r = detailOf(field[0], field, f).rates; expect(r.km).toBeUndefined(); expect(r.claims).toBeUndefined(); expect(r.box).toEqual({ v: 0, rank: null }); });
});
describe("a club's file", () => {
  const row = (h: number, a: number, x: string) => `m${h}${a},${h}.0,${a}.0,True,${x}`, matches = file("match_id,home_team,away_team,finished,home_expected_goals_xg,away_expected_goals_xg,home_total_shots,away_total_shots,home_possession,away_possession", [row(3, 14, "2.0,0.5,15,5,60,40"), row(8, 3, "1.0,1.0,8,9,,")]), shots = file(S, ["m314,5,,True,,goal,regular,head,0.6,5,50", "m314,9,,False,20.0,miss,regular,head,0.1,9,50", "m83,3,,False,10.0,save,corner,head,0.2,9,50"]), f = readFiles([{ gw: 1, matches, players: file(P, []), shots }], men, clubs);
  it("counts every shot for and against, with or without a name", () => { const c = clubOf(1, f)!; expect(c).toMatchObject({ weeks: [1, 1], gaps: [], games: 2 }); expect(c.made.shots.map((x) => [x.who, x.foe])).toEqual([[10, 3], [null, 2]]); expect(c.met.shots.map((x) => [x.who, x.by])).toEqual([[20, 2]]); });
  it("ranks per match, with the fewest best in defence", () => { const c = clubOf(1, f)!; expect(c.of).toBe(3); expect(c.made.rates).toMatchObject({ xg: { v: 1.5, rank: 1 }, shots: { v: 12, rank: 1 } }); expect(c.met.rates).toMatchObject({ xg: { v: 0.75, rank: 1 }, shots: { v: 6.5, rank: 1 } }); expect(clubOf(2, f)!.met.rates.xg).toEqual({ v: 2, rank: 3 }); expect(clubOf(2, f)!.made.rates.big).toBeUndefined(); });
  it("counts a match once its details are in, not when only the score is", () => {
    const score = { gw: 2, matches: file("match_id,home_team,away_team,finished,home_expected_goals_xg", ["late,3.0,14.0,True,"]), players: file(P, []), shots: file(S, []) }, before = readFiles([{ gw: 1, matches, players: file(P, []), shots }], men, clubs), g = readFiles([{ gw: 1, matches, players: file(P, []), shots }, score], men, clubs);
    expect(clubOf(1, g)).toEqual(clubOf(1, before)); expect(clubOf(1, g)).toMatchObject({ weeks: [1, 1], gaps: [], games: 2 }); expect(detailOf(men[0], men, g)).toMatchObject({ weeks: [1, 1], gaps: [] }); expect(clubOf(1, readFiles([score], men, clubs))).toBeNull(); expect(detailOf(men[0], men, readFiles([score], men, clubs)).weeks).toBeNull();
  });
  it("names the gameweeks that are missing in between, but not one without a match", () => {
    const g = (gw: number, home: string, xg: string) => ({ gw, matches: file("match_id,home_team,away_team,finished,home_expected_goals_xg", [`g${gw},${home},14.0,True,${xg}`]), players: file(P, []), shots: file(S, []) });
    expect(clubOf(1, readFiles([g(1, "3.0", "1"), g(2, "8.0", "1"), g(4, "3.0", ""), g(5, "3.0", "1")], men, clubs))).toMatchObject({ weeks: [1, 5], gaps: [3, 4], games: 2, of: 3 });
  });
  it("knows nothing about a club that has not played", () => { expect(clubOf(9, f)).toBeNull(); expect(clubOf(1, readFiles([], men, clubs))).toBeNull(); });
});
it("invents demo details that agree with the demo results", () => {
  const { snapshot: s, history } = demoData(Date.parse("2026-12-29T12:00:00Z")), f = demoFiles(s, history);
  for (const p of s.players) { const d = detailOf(p, s.players, f), goals = d.shots.filter((x) => x.end === "goal").length; expect(goals).toBe(p.goals); expect(d.all.goals).toBe(p.goals); for (const x of d.shots) { expect(x.deep).toBeGreaterThan(0); expect(x.wide).toBeGreaterThan(0); expect(x.wide).toBeLessThan(68); expect(x.xg).toBeGreaterThan(0); } }
  expect(demoFiles(s, history)).toEqual(f);
});
