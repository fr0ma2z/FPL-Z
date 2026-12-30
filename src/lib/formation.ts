import { POSITIONS, type Pos } from "./types";

/** Where someone stands. Rows run from the goalkeeper (0) to the forwards (3), x is a percentage of the pitch, and w is the room he has in the same unit. */
export interface Spot { row: number; x: number; w: number }
/** Room for one player in a row of one to five. Fewer players stand further apart, as they do on a real pitch. */
const ROOM = [0, 37, 37, 29, 25, 20];
export function formation(xi: number[], pos: (id: number) => Pos): Map<number, Spot> {
  const out = new Map<number, Spot>();
  for (const p of POSITIONS) { const row = xi.filter((i) => pos(i) === p), w = ROOM[row.length] ?? 100 / row.length; row.forEach((id, j) => out.set(id, { row: p - 1, x: 50 + (j - (row.length - 1) / 2) * w, w })); }
  return out;
}
/** The next eleven in the order that moves the fewest players. Whoever stays keeps his place, and a newcomer takes the place of the player he replaces. */
export function settle(before: number[], next: number[], pos: (id: number) => Pos): number[] {
  const stay = new Set(next), fresh = next.filter((i) => !before.includes(i)), out: number[] = [];
  for (const i of before) if (stay.has(i)) out.push(i); else { const k = fresh.findIndex((x) => pos(x) === pos(i)); if (k >= 0) out.push(...fresh.splice(k, 1)); }
  return [...out, ...fresh];
}
