import { describe, expect, it } from "vitest";
import { ems } from "../src/lib/fit";
describe("text that must fit on one line", () => {
  // Measured in the browser with Montserrat 700.
  it.each([["Gameweek 20", 7.453], ["Start these three", 8.852], ["58 points expected", 9.996], ["Muharemović", 7.186], ["Calvert-Lewin", 7.26], ["Gibbs-White", 6.542], ["B.Fernandes", 6.572], ["Alexander-Arnold", 9.224], ["Buy N.Jackson", 7.72], ["13 points", 4.57]])("%s is estimated closely, and never much too narrow", (text, real) => {
    expect(ems(text) / real).toBeGreaterThan(0.985); expect(ems(text) / real).toBeLessThan(1.06);
  });
  it("counts the letter spacing", () => { expect(ems("points", -0.05)).toBeCloseTo(ems("points") - 0.3); });
});
