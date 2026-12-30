/** Saves the current season from FPL's own player pages into .data/, in the archive's format, so training and tests can use every finished gameweek. Run: npx tsx scripts/current.ts 2026-27 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA } from "./archive";

const BASE = "https://fantasy.premierleague.com/api/", name = process.argv[2]; if (!name) throw new Error("Give the season, such as 2026-27.");
type Row = Record<string, unknown>;
const get = async (p: string) => { for (let k = 0; ; k++) { const r = await fetch(BASE + p, { signal: AbortSignal.timeout(30_000) }).catch(() => null); if (r?.ok) return r.json(); if (k === 3) throw new Error(`${p}: ${r?.status ?? "no answer"}`); await new Promise((d) => setTimeout(d, 1500 * 2 ** k)); } };
const cell = (v: unknown) => (v == null ? "" : typeof v === "boolean" ? (v ? "True" : "False") : `"${String(v).replaceAll('"', '""')}"`);
const csv = (rows: Row[], cols: string[]) => [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
async function main() {
  const b = await get("bootstrap-static/"), fx = (await get("fixtures/")) as Row[], done = new Set((b.events as { id: number; finished: boolean }[]).filter((e) => e.finished).map((e) => e.id));
  const pos: Record<number, string> = { 1: "GK", 2: "DEF", 3: "MID", 4: "FWD" }, rows: Row[] = [], els = b.elements as { id: number; web_name: string; element_type: number }[]; let i = 0;
  await Promise.all(Array.from({ length: 5 }, async () => { while (i < els.length) { const e = els[i++]; for (const h of (await get(`element-summary/${e.id}/`)).history as Row[]) if (done.has(h.round as number)) rows.push({ ...h, name: e.web_name, position: pos[e.element_type] }); } }));
  rows.sort((x, y) => (x.round as number) - (y.round as number) || (x.element as number) - (y.element as number));
  const dir = join(DATA, name); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "gws_merged_gw.csv"), csv(rows, ["name", "position", "element", "round", "fixture", "was_home", "value", "minutes", "starts", "goals_scored", "assists", "expected_goals", "expected_assists", "expected_goals_conceded", "clean_sheets", "goals_conceded", "defensive_contribution", "saves", "bonus", "yellow_cards", "total_points", "transfers_in"]));
  writeFileSync(join(dir, "fixtures.csv"), csv(fx, ["id", "event", "team_h", "team_a", "team_h_score", "team_a_score", "kickoff_time", "provisional_start_time", "started", "finished", "team_h_difficulty", "team_a_difficulty"]));
  console.log(`${rows.length} player matches over ${done.size} gameweeks`);
}
void main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
