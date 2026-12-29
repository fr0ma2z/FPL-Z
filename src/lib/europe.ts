import { z } from "zod";
/** API-Football v3 contract, kept separate from FPL names and IDs until a mapping is reviewed. */
export type Call = (route: string, params: Record<string, string | number>) => Promise<unknown[]>;
export const Envelope = z.object({ errors: z.union([z.array(z.unknown()), z.record(z.string(), z.unknown())]).optional(), paging: z.object({ current: z.number(), total: z.number() }).optional(), response: z.array(z.unknown()) });
const League = z.object({ league: z.object({ id: z.number(), name: z.string() }), country: z.object({ name: z.string() }), seasons: z.array(z.object({ year: z.number(), coverage: z.object({ fixtures: z.object({ statistics_players: z.boolean().optional() }).optional() }) })) });
const Team = z.object({ team: z.object({ id: z.number(), name: z.string() }) });
const side = z.object({ id: z.number(), name: z.string() }), goals = z.number().nullable();
const Fix = z.object({ fixture: z.object({ id: z.number(), date: z.string(), status: z.object({ short: z.string() }) }), league: z.object({ id: z.number(), season: z.number(), round: z.string() }), teams: z.object({ home: side, away: side }), goals: z.object({ home: goals, away: goals }) });
const Stats = z.object({ team: z.object({ id: z.number() }), players: z.array(z.object({ player: z.object({ id: z.number(), name: z.string() }), statistics: z.array(z.object({ games: z.object({ minutes: z.number().nullish(), substitute: z.boolean().nullish() }).nullish(), goals: z.object({ total: z.number().nullish(), assists: z.number().nullish() }).nullish() })) })) });
export type Comp = "UCL" | "UEL" | "UECL" | "FAC" | "LC";
export const COMP_LABEL: Record<Comp, string> = { UCL: "Champions League", UEL: "Europa League", UECL: "Conference League", FAC: "FA Cup", LC: "League Cup" };
export type Stage = "qualifying" | "league phase" | "knockout";
export interface EuroMatch { id: number; date: string | null; opp: string; venue: "H" | "A"; stage: Stage; round: string; state: "played" | "upcoming" | "postponed"; extraTime: boolean; gf: number | null; ga: number | null; players: EuroMinutes[] | null }
export interface EuroMinutes { id: number; name: string; min: number | null; started: boolean | null; g: number | null; a: number | null }
export interface EuroClub { providerId: number; name: string; comp: Comp; matches: EuroMatch[]; w: number; d: number; l: number; gf: number; ga: number; cs: number }
export interface EuroData { available: true; season: number; clubs: EuroClub[]; notes: string[]; retrievedAt: string }
const NAMES: Record<string, Comp> = { "uefa champions league": "UCL", "uefa europa league": "UEL", "uefa europa conference league": "UECL", "uefa conference league": "UECL" };
export const stageOf = (round: string): Stage => (/qualif|preliminary|play-?offs? round$|^play-?offs?$/i.test(round) && !/knockout/i.test(round) ? "qualifying" : /league (stage|phase)|group/i.test(round) ? "league phase" : "knockout");
export async function fetchEurope(season: number, call: Call, now: number, recent = 2): Promise<EuroData> {
  const comps = new Map<Comp | "PL", { id: number; players: boolean }>(), notes: string[] = [];
  for (const raw of await call("leagues", { season })) {
    const x = League.parse(raw), n = x.league.name.trim().toLowerCase(), eng = x.country.name === "England";
    const c = eng && n === "premier league" ? "PL" : eng && n === "fa cup" ? "FAC" : eng && (n === "league cup" || n === "efl cup") ? "LC" : NAMES[n]; if (!c) continue;
    if (comps.has(c)) throw new Error("The provider lists one competition twice."); const s = x.seasons.find((y) => y.year === season); if (s) comps.set(c, { id: x.league.id, players: !!s.coverage.fixtures?.statistics_players });
  }
  const pl = comps.get("PL"); if (!pl) throw new Error("The provider does not cover this Premier League season on your plan.");
  const teams = (await call("teams", { league: pl.id, season })).map((t) => Team.parse(t).team); if (teams.length !== 20) throw new Error(`The provider returned ${teams.length} Premier League clubs, not 20.`);
  const clubs: EuroClub[] = [], stats = new Map<number, z.infer<typeof Stats>[] | null>();
  for (const comp of Object.keys(COMP_LABEL) as Comp[]) {
    const c = comps.get(comp); if (!c) { notes.push(`${COMP_LABEL[comp]}: not covered this season.`); continue; }
    const list = (await call("fixtures", { league: c.id, season })).map((f) => Fix.parse(f)); if (!list.length) { notes.push(`${COMP_LABEL[comp]}: no matches returned.`); continue; }
    if (list.some((f) => f.league.id !== c.id || f.league.season !== season)) throw new Error("The provider mixed up competitions or seasons.");
    if (!c.players) notes.push(`${COMP_LABEL[comp]}: no player minutes at this provider.`);
    for (const t of teams) {
      const mine = [...new Map(list.filter((f) => f.teams.home.id === t.id || f.teams.away.id === t.id).map((f) => [f.fixture.id, f])).values()].sort((a, b) => a.fixture.date.localeCompare(b.fixture.date)); if (!mine.length) continue;
      const club: EuroClub = { providerId: t.id, name: t.name, comp, matches: [], w: 0, d: 0, l: 0, gf: 0, ga: 0, cs: 0 };
      for (const f of mine) {
        const st = f.fixture.status.short, home = f.teams.home.id === t.id, played = ["FT", "AET", "PEN"].includes(st); if (["CANC", "ABD", "AWD", "WO"].includes(st)) continue;
        const gf = home ? f.goals.home : f.goals.away, ga = home ? f.goals.away : f.goals.home;
        if (played && gf != null && ga != null) { if (gf > ga) club.w++; else if (gf === ga) club.d++; else club.l++; club.gf += gf; club.ga += ga; if (!ga) club.cs++; }
        club.matches.push({ id: f.fixture.id, date: st === "TBD" || st === "PST" ? null : f.fixture.date, opp: home ? f.teams.away.name : f.teams.home.name, venue: home ? "H" : "A", stage: stageOf(f.league.round), round: f.league.round, state: played ? "played" : st === "PST" ? "postponed" : "upcoming", extraTime: st === "AET" || st === "PEN", gf, ga, players: null });
      }
      if (c.players) for (const m of club.matches.filter((x) => x.state === "played" && x.date && now - Date.parse(x.date) < 21 * 864e5).slice(-recent)) {
        if (!stats.has(m.id)) stats.set(m.id, await call("fixtures/players", { fixture: m.id }).then((r) => r.map((x) => Stats.parse(x)), () => null));
        const s = stats.get(m.id)?.find((x) => x.team.id === t.id); if (!s) { notes.push(`${t.name}: minutes missing for one ${COMP_LABEL[comp]} match.`); continue; }
        m.players = s.players.map((p) => { const q = p.statistics[0]; return { id: p.player.id, name: p.player.name, min: q?.games?.minutes ?? null, started: q?.games?.substitute == null ? null : !q.games.substitute && (q.games.minutes ?? 0) > 0, g: q?.goals?.total ?? null, a: q?.goals?.assists ?? null }; });
      }
      clubs.push(club);
    }
  }
  return { available: true, season, clubs, notes, retrievedAt: new Date(now).toISOString() };
}
export async function readPages(get: (page: number) => Promise<unknown>, max = 20): Promise<unknown[]> {
  const out: unknown[] = []; for (let page = 1; page <= max; page++) { const e = Envelope.parse(await get(page)), errs = Array.isArray(e.errors) ? e.errors : Object.values(e.errors ?? {}); if (errs.length) throw new Error(`The European data provider reported: ${String(errs[0]).slice(0, 160)}`); out.push(...e.response); if (page >= (e.paging?.total ?? 1)) return out; } throw new Error("The provider returned too many pages.");
}

export interface MapRow { season: string; provider: string; kind: "club" | "player"; providerId: number; fplCode: number; reviewed: boolean; from?: string; to?: string }
/** Looks up a reviewed mapping valid on the match date. Unreviewed or conflicting rows stay in quarantine and return null. */
export function mapped(rows: MapRow[], q: { season: string; provider: string; kind: "club" | "player"; providerId: number; date: string }): number | null {
  const hit = rows.filter((r) => r.reviewed && r.season === q.season && r.provider === q.provider && r.kind === q.kind && r.providerId === q.providerId && (!r.from || r.from <= q.date) && (!r.to || q.date <= r.to));
  return new Set(hit.map((r) => r.fplCode)).size === 1 ? hit[0].fplCode : null;
}
