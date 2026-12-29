import "server-only";
import pg from "pg";
import { delta, type Delta, type Snap } from "@/lib/movement";
let pool: pg.Pool | null = null;
export function db(): pg.Pool | null { if (!process.env.DATABASE_URL) return null; if (!pool) { pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4, connectionTimeoutMillis: 3000 }); pool.on("error", () => {}); } return pool; }
export async function dbHealth(): Promise<"off" | "ok" | "error"> { const p = db(); if (!p) return "off"; try { await p.query("SELECT 1 FROM player_snapshots LIMIT 1"); return "ok"; } catch { return "error"; } }
export async function movement(): Promise<{ available: boolean; players: Record<number, { h1: Delta | null; h6: Delta | null; h24: Delta | null }> }> {
  const p = db(); if (!p) return { available: false, players: {} };
  const { rows } = await p.query(`SELECT player_id, taken_at, event, in_event, out_event, cost FROM player_snapshots WHERE season = (SELECT season FROM player_snapshots ORDER BY taken_at DESC LIMIT 1) AND taken_at > (SELECT max(taken_at) FROM player_snapshots) - interval '31 hours'`);
  const by = new Map<number, Snap[]>(); for (const r of rows) { if (r.in_event == null || r.out_event == null) continue; const l = by.get(r.player_id) ?? []; by.set(r.player_id, l); l.push({ at: +r.taken_at, event: r.event, in: Number(r.in_event), out: Number(r.out_event), cost: r.cost }); }
  return { available: by.size > 0, players: Object.fromEntries([...by].map(([id, s]) => [id, { h1: delta(s, 1), h6: delta(s, 6), h24: delta(s, 24) }])) };
}
export interface Report { at: string; status: string; chance: number | null; news: string }
export async function availabilityTimeline(id: number): Promise<Report[] | null> {
  const p = db(); if (!p) return null;
  const { rows } = await p.query("SELECT first_seen, status, chance, news FROM availability_reports WHERE player_id = $1 AND season = (SELECT season FROM availability_reports ORDER BY first_seen DESC LIMIT 1) ORDER BY first_seen DESC LIMIT 30", [id]);
  return rows.map((r) => ({ at: r.first_seen.toISOString(), status: r.status, chance: r.chance, news: r.news }));
}
