import "server-only";
import { readPicked } from "@/lib/entry";
import type { Picked, Season } from "@/lib/decision";
import { Bootstrap, Fixtures, History, Live, Picks, Summary, Transfers } from "@/lib/fpl-schema";
import { buildSnapshot, chipsLeft, estimateFree, readRules, toChips, toFixtures, toHistory, toPlayers, type HistoryMap } from "@/lib/normalize";
import { memory } from "@/lib/learn";
import { params } from "@/lib/model";
import { moved, replay, type Week } from "@/lib/replay";
import { saleValue } from "@/lib/rules";
import type { PastSeason, Snapshot, SourceState } from "@/lib/types";
import type { z } from "zod";
import { demoData } from "@/lib/demo";
import { cached, getJson, UpstreamError } from "./http";

const base = () => process.env.FPL_BASE_URL ?? "https://fantasy.premierleague.com/api/";
const MIN = 60_000;
async function read<S extends z.ZodType>(path: string, schema: S, ttl: number, keep = false) {
  return cached(`fpl:${path}`, ttl, async () => {
    const r = schema.safeParse(await getJson(base() + path, {}, 3, keep ? ttl / 1000 : 0));
    if (!r.success) throw new UpstreamError(`FPL changed its data format (${r.error.issues[0].path.slice(0, 4).join(".")}).`, null, false);
    return r.data as z.infer<S>;
  });
}
async function limit<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } })); return out;
}
interface Built { snapshot: Snapshot; history: HistoryMap }
export async function liveData(): Promise<Built> {
  const [b, f] = await Promise.all([read("bootstrap-static/", Bootstrap, 5 * MIN), read("fixtures/", Fixtures, 10 * MIN)]);
  const done = b.data.events.filter((e) => e.finished).map((e) => e.id);
  // Settled gameweeks are kept for six hours so later FPL corrections still arrive; the two newest are checked more often.
  // The gameweek being played joins in as soon as one of its matches is over, so forecasts learn from it the same night.
  const now = b.data.events.find((e) => e.is_current && !e.finished)?.id, want = now != null && f.data.some((x) => x.event === now && (x.finished || x.finished_provisional)) ? [...done, now] : done;
  const weeks = await limit(want, 4, async (gw) => { try { const old = gw < done.length - 1, r = await read(`event/${gw}/live/`, Live, gw === now ? 5 * MIN : old ? 360 * MIN : 30 * MIN, old); return { gw, ...r }; } catch { return null; } });
  const got = weeks.filter((w) => w != null), missing = want.length - got.length;
  const src = (name: string, x: { retrievedAt: string; stale: boolean; error: string | null }): SourceState => ({ name, retrievedAt: x.retrievedAt, stale: x.stale, error: x.error });
  const sources = [src("FPL players and prices", b), src("FPL fixtures", f)];
  if (want.length) { const old = got.map((w) => w.retrievedAt).sort()[0] ?? null, bad = got.some((w) => w.stale) || missing > 0; sources.push({ name: "Match results", retrievedAt: old, stale: bad, error: missing ? `${missing} of ${want.length} gameweeks could not be loaded, so forecasts use fewer matches.` : bad ? "Some gameweeks are from an earlier copy." : null }); }
  const key = [b.retrievedAt, f.retrievedAt, ...got.map((w) => w.retrievedAt), sources.map((s) => s.stale)].join();
  const { data } = await cached(`build:${key}`, MIN, async () => {
    const players = toPlayers(b.data), fixtures = toFixtures(f.data), history = toHistory(got.map((w) => ({ gw: w.gw, live: w.data })), players, fixtures);
    const y = Number((b.data.events[0].deadline_time ?? "").slice(0, 4));
    const snapshot = buildSnapshot({ mode: "live", season: y ? `${y}/${String(y + 1).slice(2)}` : "unknown", now: Date.now(), sources, events: b.data.events.map((e) => ({ id: e.id, name: e.name, deadline: e.deadline_time, isNext: e.is_next, isCurrent: e.is_current, finished: e.finished, dataChecked: e.data_checked, average: e.average_entry_score })), rules: readRules(b.data), chips: toChips(b.data), clubs: b.data.teams.map((t) => ({ id: t.id, code: t.code, name: t.name, short: t.short_name })), players, fixtures, history });
    return { snapshot, history };
  });
  return data;
}
export interface Learning { newest: number | null; next: number | null; weeks: Week[]; moved: Record<number, [number, number]> }
/** How close the forecast came in every finished gameweek, and what the newest matches changed. Uses only data already read, so it asks FPL for nothing. */
export async function learning(mode: string | null): Promise<Learning> {
  const { snapshot: s, history } = await data(mode), finished = s.events.filter((e) => e.finished).map((e) => e.id), newest = s.learned.now?.gw ?? finished.at(-1) ?? null, next = s.nextGw;
  const { data: d } = await cached(`learning:${[s.mode, s.season, next, newest, finished.length, s.learned.games]}`, 360 * MIN, async () => { const input = { players: s.players, history, fixtures: s.fixtures, rules: s.rules, params, memory }; return { newest, next, weeks: replay(input, finished), moved: newest && next ? moved(input, newest, next) : {} }; });
  return d;
}
export async function data(mode: string | null): Promise<Built> { return mode === "demo" ? demoData(Date.now()) : liveData(); }

/** Earlier seasons from FPL's player page. Expected goals started in 2022/23 and starts with them, so older zeros mean not recorded. */
export async function pastSeasons(id: number): Promise<PastSeason[]> {
  const r = await read(`element-summary/${id}/`, Summary, 24 * 60 * MIN);
  return r.data.history_past.map((h) => { const old = Number(h.season_name.slice(0, 4)) < 2022; return { season: h.season_name, from: h.start_cost, to: h.end_cost, pts: h.total_points, min: h.minutes, starts: old ? null : h.starts, g: h.goals_scored, a: h.assists, cs: h.clean_sheets, bonus: h.bonus, xg: old ? null : h.expected_goals, xa: old ? null : h.expected_assists }; }).reverse();
}
export interface EntryImport { gw: number; freeHitSkipped: boolean; squad: { id: number; sell: number; sellEstimated: boolean }[]; bank: number | null; free: number | null; chips: string[] | null; recent: { out: number; in: number; gw: number; time: string }[]; picked: Picked | null; season: Season | null; notes: string[] }
export async function importEntry(id: number): Promise<EntryImport> {
  const { snapshot: s } = await liveData(); const notes: string[] = [];
  let gw = s.currentGw; if (!gw) throw new UpstreamError("No gameweek has been played yet, so there are no public picks. Add your 15 by hand.", null, false);
  let p = (await read(`entry/${id}/event/${gw}/picks/`, Picks, 5 * MIN)).data, freeHitSkipped = false; const latestBank = p.entry_history?.bank ?? null, total = p.entry_history?.total_points ?? null, rank = p.entry_history?.overall_rank ?? null;
  while (p.active_chip === "freehit" && gw > 1) { gw--; freeHitSkipped = true; p = (await read(`entry/${id}/event/${gw}/picks/`, Picks, 60 * MIN)).data; }
  const ids = p.picks.map((x) => x.element); if (ids.length !== 15 || new Set(ids).size !== 15) throw new UpstreamError("FPL returned an incomplete squad. Add your 15 by hand.", null, false);
  const [h, t] = await Promise.all([read(`entry/${id}/history/`, History, 5 * MIN).catch(() => null), read(`entry/${id}/transfers/`, Transfers, 5 * MIN).catch(() => null)]);
  const by = new Map(s.players.map((x) => [x.id, x])), bought = new Map<number, number>();
  const fh = new Set(h?.data.chips.filter((c) => c.name === "freehit").map((c) => c.event));
  for (const x of [...(t?.data ?? [])].sort((a, b) => a.time.localeCompare(b.time))) if (!fh.has(x.event)) bought.set(x.element_in, x.element_in_cost);
  const recent = (t?.data ?? []).filter((x) => !fh.has(x.event)).sort((a, b) => b.time.localeCompare(a.time)).map((x) => ({ out: x.element_out, in: x.element_in, gw: x.event, time: x.time }));
  const squad = ids.map((i) => { const q = by.get(i); const now = q?.cost ?? 0, paid = bought.get(i) ?? (q && q.costStart != null ? now - q.costStart : now); return { id: i, sell: t ? saleValue(paid, now) : now, sellEstimated: true }; });
  notes.push(`These picks were published for GW${gw}. Transfers you made since then are private and do not appear.`);
  if (freeHitSkipped) notes.push("You played a Free Hit, so this is your permanent squad from the gameweek before it.");
  notes.push(t ? "Selling prices are worked out from your public transfer history. Check them against the FPL Transfers page." : "Transfer history was unavailable, so selling prices show today's price. Correct them.");
  return { gw, freeHitSkipped, squad, bank: freeHitSkipped ? p.entry_history?.bank ?? null : latestBank, free: h ? estimateFree(h.data, s.rules.maxFree) : null, chips: h && s.nextGw ? chipsLeft(s.chips, h.data.chips, s.nextGw) : null, recent, picked: readPicked(p, gw, s), season: total == null ? null : { gw: s.currentGw!, points: total, rank }, notes };
}
