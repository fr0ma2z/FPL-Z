/**
 * The model checks itself. It replays every finished gameweek with only the matches before it and compares the answer
 * with what happened, so the numbers on the "What it has learned" page update without anyone running a test.
 */
import { learn, type Stored } from "./learn";
import { forecast, type ModelPlayer, type Params } from "./model";
import type { Fixture, HistRow, Player, Rules } from "./types";

type History = Map<number, HistRow[]>;
interface Input { players: Player[]; history: History; fixtures: Fixture[]; rules: Rules; params: Params; memory: Stored }
/** Average miss in points per player: the model, his recent average, and the same model if it had stopped learning early. */
export interface Week { gw: number; players: number; miss: number; form: number; stopped: number }
export const FIRST = 4;
/** Today's price, news and flags were not known then, so the replay uses the price on opening day and no flags. */
const then = (p: Player): ModelPlayer => ({ id: p.id, team: p.team, pos: p.pos, cost: p.cost - (p.costStart ?? 0), status: "a", chance: null, news: "" });
const unplayed = (fixtures: Fixture[], from: number) => fixtures.map((f) => (f.gw != null && f.gw < from ? f : { ...f, hs: null, as: null, finished: false }));
const until = (history: History, from: number): History => new Map([...history].map(([id, rows]) => [id, rows.filter((r) => r.gw < from)]));

export function replay({ players, history, fixtures, rules, params, memory }: Input, finished: number[]): Week[] {
  const squad = players.map(then), weeks: Week[] = [], start = learn(params, memory, squad, until(history, FIRST), unplayed(fixtures, FIRST), FIRST);
  for (const gw of finished.filter((g) => g >= FIRST)) {
    const past = until(history, gw), base = { players: squad, gws: [gw], deadlines: {}, rules };
    const now = forecast({ ...base, history: past, fixtures: unplayed(fixtures, gw) }, learn(params, memory, squad, past, unplayed(fixtures, gw), gw));
    const old = forecast({ ...base, history: until(history, FIRST), fixtures: unplayed(fixtures, FIRST) }, start);
    let n = 0, a = 0, b = 0, c = 0;
    for (const p of squad) {
      const rows = history.get(p.id), hit = rows?.find((r) => r.gw === gw), last = rows?.filter((r) => r.gw < gw && r.gw >= gw - 4) ?? [];
      if (!hit || !hit.fixtures.length || !last.some((r) => r.min > 0)) continue;
      const form = hit.fixtures.length * last.reduce((x, r) => x + r.pts, 0) / Math.max(1, last.reduce((x, r) => x + r.fixtures.length, 0));
      n++; a += Math.abs(now.players[p.id].gws[gw].xp - hit.pts); b += Math.abs(form - hit.pts); c += Math.abs(old.players[p.id].gws[gw].xp - hit.pts);
    }
    if (n) weeks.push({ gw, players: n, miss: a / n, form: b / n, stopped: c / n });
  }
  return weeks;
}
/** The next gameweek's forecast with and without the newest results, so a person can see what the last matches changed. */
export function moved({ players, history, fixtures, rules, params, memory }: Input, newest: number, next: number): Record<number, [number, number]> {
  const all = { players, gws: [next], deadlines: {}, rules }, run = (h: History, f: Fixture[]) => forecast({ ...all, history: h, fixtures: f }, learn(params, memory, players, h, f, next));
  const before = run(until(history, newest), unplayed(fixtures, newest)), after = run(history, fixtures), out: Record<number, [number, number]> = {};
  for (const p of players) { const r = history.get(p.id)?.find((x) => x.gw === newest); if (!r) continue; const a = before.players[p.id].gws[next].xp, b = after.players[p.id].gws[next].xp; out[p.id] = [Math.round(a * 100) / 100, Math.round(b * 100) / 100]; }
  return out;
}
