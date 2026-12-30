import { describe, expect, it } from "vitest";
import { formation, settle } from "../src/lib/formation";
import type { Pos } from "../src/lib/types";
// The first digit of an id is the position, so 21 is a defender.
const pos = (i: number) => Math.floor(i / 10) as Pos;
const team = (d: number, m: number, f: number) => [10, ...Array.from({ length: d }, (_, i) => 20 + i), ...Array.from({ length: m }, (_, i) => 30 + i), ...Array.from({ length: f }, (_, i) => 40 + i)];
describe("formation", () => {
  it("fits every legal formation on the pitch with nobody on top of anybody", () => {
    for (const [d, m, f] of [[3, 4, 3], [3, 5, 2], [4, 3, 3], [4, 4, 2], [4, 5, 1], [5, 2, 3], [5, 3, 2], [5, 4, 1]]) {
      const at = formation(team(d, m, f), pos); expect(at.size).toBe(11);
      for (let r = 0; r < 4; r++) { const row = [...at.values()].filter((s) => s.row === r).sort((a, b) => a.x - b.x); for (const s of row) { expect(s.x - s.w / 2).toBeGreaterThanOrEqual(-0.01); expect(s.x + s.w / 2).toBeLessThanOrEqual(100.01); } row.slice(1).forEach((s, i) => expect(s.x - row[i].x).toBeGreaterThanOrEqual(s.w - 0.01)); expect(row.reduce((a, s) => a + s.x, 0) / row.length).toBeCloseTo(50, 6); }
    }
  });
  it("puts the goalkeeper first and the forwards last", () => { const at = formation(team(4, 4, 2), pos); expect(at.get(10)).toMatchObject({ row: 0, x: 50 }); expect(at.get(40)!.row).toBe(3); });
});
describe("settle", () => {
  it("gives a newcomer the place of the player he replaces and leaves the rest alone", () => { expect(settle([10, 20, 21, 22, 23, 30, 31, 32, 33, 40, 41], [41, 40, 10, 20, 34, 21, 22, 23, 30, 31, 33], pos)).toEqual([10, 20, 21, 22, 23, 30, 31, 34, 33, 40, 41]); });
  it("copes with a change of formation", () => { const next = settle([10, 20, 21, 22, 23, 30, 31, 32, 33, 40, 41], [10, 20, 21, 22, 30, 31, 32, 33, 40, 41, 42], pos); expect(next).toEqual([10, 20, 21, 22, 30, 31, 32, 33, 40, 41, 42]); });
  it("keeps every player exactly once", () => { const next = settle([10, 20, 21, 22, 30], [30, 11, 25, 26, 20, 31], pos); expect([...next].sort()).toEqual([11, 20, 25, 26, 30, 31]); });
});
