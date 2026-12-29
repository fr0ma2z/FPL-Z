/**
 * Rehearsal server: serves the real 2026-27 archive (up to GW10) in the shape of FPL's API, for testing without FPL access.
 * Dates move so the next deadline is two days away. Never use it for advice. Run: npx tsx scripts/archive-server.ts
 */
import { createServer } from "node:http";
import { load, n, season } from "./archive";
import { DEFAULT_SCORING as S } from "../src/lib/rules";
const YEAR = "2026-27", s = await season(YEAR), raw = await load(YEAR, "players_raw.csv"), teams = await load(YEAR, "teams.csv"), merged = await load(YEAR, "gws/merged_gw.csv");
const last = Math.max(...s.gws), next = last + 1, first = (gw: number) => Math.min(...s.fixtures.filter((f) => f.gw === gw && f.kickoff).map((f) => Date.parse(f.kickoff!))) - 90 * 60_000, shift = process.env.NO_SHIFT ? 0 : Date.now() + 2 * 864e5 - first(next), move = (d: string | null) => (d ? new Date(Date.parse(d) + shift).toISOString() : null);
const val = (x: string) => (x === "None" || x === "" ? null : x === "True" ? true : x === "False" ? false : /^-?\d+$/.test(x) ? Number(x) : x), text = new Set(["web_name", "news", "scout_news_link", "status", "news_added"]);
const K = (r: Record<number, number>) => ({ GKP: r[1], DEF: r[2], MID: r[3], FWD: r[4] });
const events = Array.from({ length: 38 }, (_, i) => i + 1).map((id) => ({ id, name: `Gameweek ${id}`, deadline_time: new Date(first(id) + shift).toISOString(), is_next: id === next, is_current: id === last, finished: id <= last, data_checked: id <= last }));
const bootstrap = { events, teams: teams.map((t) => ({ id: n(t.id), code: n(t.code), name: t.name, short_name: t.short_name })), element_types: [[1, 2, 1, 1], [2, 5, 3, 5], [3, 5, 2, 5], [4, 3, 1, 3]].map(([id, a, b, c]) => ({ id, squad_select: a, squad_min_play: b, squad_max_play: c })),
  elements: raw.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === "news_added" ? move(v === "None" ? null : v || null) : text.has(k) ? v : k === "price_change_projections" || k === "scout_risks" ? null : val(v)]))),
  chips: ["wildcard", "freehit", "bboost", "3xc"].flatMap((name, i) => [{ id: 2 * i + 1, name, start_event: i < 2 ? 2 : 1, stop_event: 19 }, { id: 2 * i + 2, name, start_event: 20, stop_event: 38 }]), game_settings: { squad_team_limit: 3 }, game_config: { scoring: { short_play: S.short, long_play: S.long, goals_scored: K(S.goal), assists: S.assist, clean_sheets: K(S.cs), goals_conceded: K(S.concede), yellow_cards: S.yellow } } };
const fixtures = s.fixtures.map((f) => ({ id: f.id, event: f.gw, team_h: f.home, team_a: f.away, team_h_score: f.hs, team_a_score: f.as, kickoff_time: move(f.kickoff), provisional_start_time: f.provisional, started: f.started, finished: f.finished, team_h_difficulty: f.fdrHome, team_a_difficulty: f.fdrAway }));
const live = (gw: number) => { const m = new Map<number, { id: number; stats: Record<string, number>; explain: { fixture: number }[] }>(); for (const r of merged) { if (n(r.round) !== gw) continue; const id = n(r.element), e = m.get(id) ?? { id, stats: {}, explain: [] }; m.set(id, e); e.explain.push({ fixture: n(r.fixture) }); for (const k of ["minutes", "goals_scored", "assists", "clean_sheets", "goals_conceded", "saves", "bonus", "yellow_cards", "total_points", "starts", "expected_goals", "expected_assists", "expected_goals_conceded", "defensive_contribution"]) e.stats[k] = (e.stats[k] ?? 0) + n(r[k]); } return { elements: [...m.values()] }; };
// One made-up entry whose squad is the most-owned affordable legal 15.
const pick: number[] = []; { let cash = 1000; const q: Record<number, number> = { 1: 2, 2: 5, 3: 5, 4: 3 }, club: Record<number, number> = {}; const all = [...raw].sort((a, b) => Number(b.selected_by_percent) - Number(a.selected_by_percent)); for (const r of all) { const p = n(r.element_type), left = Object.values(q).reduce((a, b) => a + b, 0); if (!q[p] || (club[n(r.team)] ?? 0) > 2 || cash - n(r.now_cost) < (left - 1) * 45) continue; q[p]--; club[n(r.team)] = (club[n(r.team)] ?? 0) + 1; cash -= n(r.now_cost); pick.push(n(r.id)); } }
const picks = (chip: string | null) => ({ active_chip: chip, picks: pick.map((element) => ({ element })), entry_history: { bank: 12 } });
createServer((q, r) => {
  const p = (q.url ?? "").replace(/^\/api\//, "").split("?")[0]; let b: unknown, m;
  if (p === "bootstrap-static/") b = bootstrap; else if (p === "fixtures/") b = fixtures; else if ((m = /^event\/(\d+)\/live\/$/.exec(p))) b = live(Number(m[1]));
  else if ((m = /^entry\/(1|2)\/event\/(\d+)\/picks\/$/.exec(p))) b = picks(m[1] === "2" && Number(m[2]) === last ? "freehit" : null);
  else if (/^entry\/(1|2)\/history\/$/.test(p)) b = { current: s.gws.map((event) => ({ event, event_transfers: event > 1 && event % 2 ? 1 : 0 })), chips: [{ name: "3xc", event: 4 }] }; else if (/^entry\/(1|2)\/transfers\/$/.test(p)) b = [];
  r.writeHead(b ? 200 : 404, { "content-type": "application/json" }); r.end(JSON.stringify(b ?? { detail: "Not found." }));
}).listen(Number(process.env.PORT ?? 4010), "127.0.0.1", () => console.log("archive server ready"));
