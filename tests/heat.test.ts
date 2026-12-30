import { describe, expect, it } from "vitest";
import { density } from "@/lib/heat";

describe("the heat map", () => {
  it("is brightest where most points lie and fades to nothing", () => {
    const d = density([[5, 5], [5, 5], [15, 5]], 21, 11, 4), at = (x: number, y: number) => d[y * 21 + x];
    expect(at(5, 5)).toBe(1); expect(at(15, 5)).toBeCloseTo(0.5); expect(at(7, 5)).toBeLessThan(1); expect(at(7, 5)).toBeGreaterThan(at(8, 5)); expect(at(10, 5)).toBe(0); expect(at(5, 7)).toBeCloseTo(at(7, 5));
  });
  it("keeps points at the edge inside the picture, and draws nothing for no points", () => { const d = density([[0, 0], [20.4, 10.4]], 21, 11, 4); expect(d).toHaveLength(231); expect(d[0]).toBeGreaterThan(0.9); expect(d[230]).toBeGreaterThan(0.9); expect(Math.max(...density([], 5, 5, 4))).toBe(0); });
});
