import type { Picked } from "./decision";
import { realisedPoints } from "./lineup";
import { STAT } from "./stats";
import type { Fixture, Snapshot } from "./types";

export type Official = Record<string, { pts: number; min: number }>;
/** Where a gameweek stands for one team. `on` counts the players in a match right now, `left` those whose match has yet to start, and `points` holds what each of the 15 has so far, the captain's already multiplied. */
export interface Score { state: "before" | "playing" | "done"; total: number; on: number; left: number; points: Map<number, number | null> }
const mine = (fx: Fixture[], gw: number, team: number) => fx.filter((f) => f.gw === gw && (f.home === team || f.away === team));
/** Until the last whistle this adds up the eleven as picked. After it, FPL's automatic substitutions count too, when the official minutes are known. */
export function score(s: Snapshot, p: Picked, official?: Official | null): Score {
  const by = new Map(s.players.map((x) => [x.id, x])), l = p.lineup, live = p.gw === s.currentGw, all = s.fixtures.filter((f) => f.gw === p.gw), games = (id: number) => mine(s.fixtures, p.gw, by.get(id)?.team ?? -1);
  const raw = (id: number) => { const q = by.get(id); if (official?.[id] && !live) return official[id].pts; return q && live && games(id).some((f) => f.started) ? STAT.get("event_points")!.get(q, s) ?? 0 : null; };
  const points = new Map([...l.xi, ...l.bench].map((id) => { const v = raw(id); return [id, v == null ? null : v * (id === l.captain ? p.captainX : 1)]; }));
  const state = !all.some((f) => f.started) ? "before" : all.every((f) => f.finished) ? "done" : "playing", count = p.boost ? [...l.xi, ...l.bench] : l.xi;
  const total = state === "done" && official ? realisedPoints(l, (id) => official[id] ?? { pts: 0, min: 0 }, s.rules, p.captainX, p.boost) : count.reduce((a, id) => a + (points.get(id) ?? 0), 0);
  const on = count.filter((id) => games(id).some((f) => f.started && !f.finished));
  return { state, total, on: on.length, left: count.filter((id) => !on.includes(id) && games(id).some((f) => !f.started)).length, points };
}
