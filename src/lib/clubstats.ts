import type { ClubStat, Fixture, HistRow, Player } from "./types";
/** Team xG is the sum of its players' xG, and xGA is what opponents created. FPL publishes neither directly. */
export function clubStats(clubs: { id: number }[], players: Player[], fixtures: Fixture[], history: Map<number, HistRow[]>): Record<number, ClubStat> {
  const out: Record<number, ClubStat> = Object.fromEntries(clubs.map((c) => [c.id, { played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, cs: 0, xg: 0, xga: 0, form: "" }])), by = new Map(fixtures.map((f) => [f.id, f]));
  for (const f of [...fixtures].sort((a, b) => (a.kickoff ?? "").localeCompare(b.kickoff ?? ""))) {
    if (!f.finished || f.hs == null || f.as == null) continue;
    for (const [id, gf, ga] of [[f.home, f.hs, f.as], [f.away, f.as, f.hs]] as const) { const c = out[id]; if (!c) continue; c.played++; c.gf += gf; c.ga += ga; if (!ga) c.cs++; const r = gf > ga ? "W" : gf === ga ? "D" : "L"; c[r.toLowerCase() as "w" | "d" | "l"]++; c.form = (c.form + r).slice(-5); }
  }
  for (const p of players) for (const r of history.get(p.id) ?? []) for (const i of r.fixtures) {
    const f = by.get(i); if (!f?.finished || !out[f.home] || !out[f.away] || (f.home !== p.team && f.away !== p.team)) continue; const x = r.xg / r.fixtures.length;
    out[p.team].xg += x; out[f.home === p.team ? f.away : f.home].xga += x;
  }
  for (const c of Object.values(out)) { c.xg = Math.round(c.xg * 100) / 100; c.xga = Math.round(c.xga * 100) / 100; }
  return out;
}

/** Club ids in league order: points, goal difference, goals. FPL does not publish deducted points. */
export const leagueTable = (s: { clubs: { id: number }[]; clubStats: Record<number, ClubStat> }): number[] => s.clubs.map((c) => c.id).sort((a, b) => { const x = s.clubStats[a], y = s.clubStats[b]; return y.w * 3 + y.d - x.w * 3 - x.d || y.gf - y.ga - x.gf + x.ga || y.gf - x.gf || a - b; });
