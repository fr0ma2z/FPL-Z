import type { Pos, Rules, Scoring } from "./types";

/**
 * Scoring for 2025/26 and 2026/27. Checked by recomputing every official player score in the public
 * archive for both seasons (36,319 player-matches, no mismatches). See DECISIONS.md.
 */
export const DEFAULT_SCORING: Scoring = {
  short: 1, long: 2, goal: { 1: 10, 2: 6, 3: 5, 4: 4 }, assist: 3, cs: { 1: 4, 2: 4, 3: 1, 4: 0 },
  concede: { 1: -1, 2: -1, 3: 0, 4: 0 }, savesPer: 3,
  dc: { 1: 0, 2: 2, 3: 2, 4: 2 }, dcNeed: { 1: 99, 2: 10, 3: 12, 4: 12 }, yellow: -1,
};
export const DEFAULT_RULES: Rules = {
  squad: { 1: { select: 2, min: 1, max: 1 }, 2: { select: 5, min: 3, max: 5 }, 3: { select: 5, min: 2, max: 5 }, 4: { select: 3, min: 1, max: 3 } },
  clubLimit: 3, hit: 4, maxFree: 5, transferCap: 20, scoring: DEFAULT_SCORING, source: "default",
};

/** Sale value in tenths: half of any profit, rounded down, or the current price after a fall. */
export function saleValue(purchase: number, current: number): number {
  return current > purchase ? purchase + Math.floor((current - purchase) / 2) : current;
}

/** Free transfers available next gameweek after making `used` this gameweek. */
export function nextFree(free: number, used: number, maxFree: number): number {
  return Math.min(maxFree, Math.max(0, free - used) + 1);
}
export const hitCost = (free: number, used: number, hit: number) => Math.max(0, used - free) * hit;

export function matchPoints(pos: Pos, r: { min: number; g: number; a: number; cs: number; gc: number; saves: number; dc: number; bonus: number; yc: number }, s: Scoring): number {
  if (r.min <= 0) return 0;
  return (r.min >= 60 ? s.long : s.short) + r.g * s.goal[pos] + r.a * s.assist + (r.min >= 60 && r.cs ? s.cs[pos] : 0)
    + s.concede[pos] * Math.floor(r.gc / 2) + (pos === 1 ? Math.floor(r.saves / s.savesPer) : 0)
    + (r.dc >= s.dcNeed[pos] ? s.dc[pos] : 0) + r.bonus + r.yc * s.yellow;
}
