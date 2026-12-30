import type { Picked } from "./decision";
import { bestXi } from "./lineup";
import { rng } from "./simulate";
import { buildSnapshot, type HistoryMap } from "./normalize";
import { DEFAULT_RULES, matchPoints } from "./rules";
import type { Club, Fixture, HistRow, Player, Pos, Snapshot } from "./types";

const CLUBS = ["Oak Vale", "Fairford", "Riverside", "Whitestone", "Eastfield", "Northbank", "Kingsmoor", "Ashcombe", "Larkhill", "Millbrook"];
const NAMES = "Vale Field North Stroud Lark Mead Ash Grove Banks Moss Lake Ridge Elm Flint Reed Stone Finch Wood Beck Marsh Hill Green Day Dale Pike Cole Frost Heath Swift Birch Penn Rook Sand Thorn Wren Yates Brook Crane Dunn Ford Gale Hart Ives Kerr Lowe Nash Orme Pell Quill Rowe Shaw Tate Usher Voss Webb York Bligh Croft Drew Eads Firth Gorse Hale Innes Joss Kemp Lyle Marr Neave Oram Platt Rusk Sayer Toft Ure Vine Wace Yarr Abell Boon Cripps Drake Ellis Fenn Gray Hurst Isham Judd Knox Lund Mott Nunn Orr Pugh Rand Sykes Trent Udall Vance Wilde Yeo Amory Blunt Coyle Dyer Etty Flood Glyn Hoare Ingle Jupp Kitto Leake Mabey Noakes Opie Parr Raine Scully Tarr Upton Vesey Wragg Yule Aske Brack Colt Doyle Eyre Frayn Gow Hext Ince Jago Kyte Lamb Munt Nye Oakes Prynn Royle Sharp Tuck Uren Varley Weir Zeal".split(" ");
const per90 = (rows: HistRow[], k: "xg" | "xa" | "dc" | "saves" | "xgc" | "gc" | "cs" | "starts") => { const m = rows.reduce((a, r) => a + r.min, 0); return m ? Math.round((rows.reduce((a, r) => a + r[k], 0) * 9000) / m) / 100 : 0; };
function demoExtra(rows: HistRow[], cost: number): Record<string, number> {
  const pts = rows.reduce((a, r) => a + r.pts, 0), games = rows.filter((r) => r.min).length || 1;
  return { event_points: rows[rows.length - 1].pts, points_per_game: Math.round((pts / games) * 10) / 10, value_season: Math.round((pts / cost) * 100) / 10, goals_conceded: rows.reduce((a, r) => a + r.gc, 0), yellow_cards: rows.reduce((a, r) => a + r.yc, 0), expected_goals_per_90: per90(rows, "xg"), expected_assists_per_90: per90(rows, "xa"), expected_goal_involvements_per_90: Math.round((per90(rows, "xg") + per90(rows, "xa")) * 100) / 100, defensive_contribution_per_90: per90(rows, "dc"), saves_per_90: per90(rows, "saves"), expected_goals_conceded_per_90: per90(rows, "xgc"), goals_conceded_per_90: per90(rows, "gc"), clean_sheets_per_90: per90(rows, "cs"), starts_per_90: per90(rows, "starts") };
}
let memo: { day: number; built: { snapshot: Snapshot; history: HistoryMap } } | null = null;

/** Invented clubs, players and results. The app runs exactly the same code on this as on live data. */
export function demoData(now: number): { snapshot: Snapshot; history: HistoryMap } {
  const day = Math.floor(now / 3_600_000); if (memo?.day === day) return memo.built;
  const r = rng(7), NEXT = 13, LAST = 20, date = (gw: number, h = 0) => new Date(day * 3_600_000 + ((gw - NEXT) * 7 * 24 + 50 + h) * 3_600_000).toISOString();
  const clubs: Club[] = CLUBS.map((name, i) => ({ id: i + 1, code: 900 + i, name, short: name.replace(" ", "").slice(0, 3).toUpperCase() }));
  const power = clubs.map((_, i) => 1.35 - i * 0.07), fixtures: Fixture[] = []; let fid = 1;
  for (let gw = 1; gw <= LAST; gw++) { // circle-method rounds
    const ring = [0, ...Array.from({ length: 9 }, (_, i) => ((i + gw) % 9) + 1)];
    for (let i = 0; i < 5; i++) { const [a, b] = gw % 2 ? [ring[i], ring[9 - i]] : [ring[9 - i], ring[i]]; const done = gw < NEXT;
      const goals = (m: number) => { let k = 0, p = r(); const l = Math.exp(-m); while (p > l) { k++; p *= r(); } return k; };
      fixtures.push({ id: fid++, gw, home: a + 1, away: b + 1, hs: done ? goals(1.5 * power[a] / power[b]) : null, as: done ? goals(1.3 * power[b] / power[a]) : null, kickoff: date(gw, 2 + i), provisional: gw > NEXT + 3, started: done, finished: done, fdrHome: power[b] > 1.1 ? 4 : power[b] > 0.9 ? 3 : 2, fdrAway: power[a] > 1.1 ? 4 : power[a] > 0.9 ? 3 : 2 }); }
  }
  // One match moves to make a double and a blank, and one loses its date.
  const mv = fixtures.find((f) => f.gw === NEXT + 2)!; mv.gw = NEXT + 1; mv.kickoff = date(NEXT + 1, 72);
  const post = fixtures.filter((f) => f.gw === NEXT + 3)[1]; post.gw = null; post.kickoff = null;
  const tbc = fixtures.filter((f) => f.gw === NEXT + 4)[2]; tbc.kickoff = null; tbc.provisional = true;
  const shape: Pos[] = [1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4], players: Player[] = [], history: HistoryMap = new Map(); let id = 1;
  for (const c of clubs) {
    const seen: Record<number, number> = {};
    for (const pos of shape) {
      const depth = (seen[pos] = (seen[pos] ?? 0) + 1), first = depth <= { 1: 1, 2: 4, 3: 4, 4: 1 }[pos], q = power[c.id - 1] * (1.25 - depth * 0.1) * (0.8 + r() * 0.5);
      const cost = Math.round((pos === 1 ? 45 : pos === 2 ? 42 : pos === 3 ? 48 : 55) + (first ? 6 : 0) + (pos > 2 ? 32 : 10) * Math.max(0, q - 0.8)), rows: HistRow[] = [];
      const sr = first ? 0.8 + r() * 0.17 : 0.06 + r() * 0.3, gx = { 1: 0, 2: 0.05, 3: 0.2, 4: 0.42 }[pos] * q, ax = { 1: 0, 2: 0.08, 3: 0.17, 4: 0.1 }[pos] * q;
      for (let gw = 1; gw < NEXT; gw++) { const f = fixtures.find((x) => x.gw === gw && (x.home === c.id || x.away === c.id))!; const st = r() < sr, min = st ? (r() < 0.85 ? 90 : 58) : r() < 0.4 ? 20 : 0, opp = f.home === c.id ? f.as! : f.hs!, own = f.home === c.id ? f.hs! : f.as!, k = min / 90;
        const h: HistRow = { gw, fixtures: [f.id], min, starts: st ? 1 : 0, g: own && r() < gx * k * 1.3 ? 1 : 0, a: own && r() < ax * k * 1.3 ? 1 : 0, xg: Math.round(gx * k * (0.5 + r()) * 100) / 100, xa: Math.round(ax * k * (0.5 + r()) * 100) / 100, xgc: 1.3 * k, cs: opp === 0 && min >= 60 ? 1 : 0, gc: Math.round(opp * k), dc: pos === 1 ? 0 : Math.round(({ 2: 8.5, 3: 8, 4: 4 } as Record<number, number>)[pos] * k * (0.6 + r() * 0.8)), saves: pos === 1 ? Math.round(3 * k * r() * 2) : 0, bonus: 0, yc: min && r() < 0.13 ? 1 : 0, pts: 0 };
        if (h.g + h.a && r() < 0.5) h.bonus = 1 + Math.floor(r() * 3); h.pts = matchPoints(pos, h, DEFAULT_RULES.scoring); rows.push(h); }
      const sum = (k: keyof HistRow) => Math.round(rows.reduce((a, x) => a + (x[k] as number), 0) * 100) / 100, form = Math.round(rows.slice(-4).reduce((a, x) => a + x.pts, 0) / 4 * 10) / 10, start = cost - Math.round(r() * 4 - 2);
      history.set(id, rows);
      players.push({ id, code: 9000 + id, name: NAMES[(id - 1) % NAMES.length] + (id > NAMES.length ? " Jr" : ""), team: c.id, pos, cost, status: "a", chance: null, news: "", newsAdded: null, newsLink: null, eligible: true, epNext: form, owned: Math.round((first ? 4 + r() * 25 * q : r() * 2) * 10) / 10, inEvent: Math.round(r() * (first ? 90000 : 4000) * q), outEvent: Math.round(r() * (first ? 60000 : 6000)), inTotal: Math.round(r() * 2e6), outTotal: Math.round(r() * 1.5e6), costEvent: 0, costStart: cost - start, priceLikelihood: null, starts: sum("starts"), minutes: sum("min"), points: sum("pts"), form, goals: sum("g"), assists: sum("a"), xg: sum("xg"), xa: sum("xa"), xgi: Math.round((sum("xg") + sum("xa")) * 100) / 100, xgc: sum("xgc"), cs: sum("cs"), saves: sum("saves"), bonus: sum("bonus"), dc: sum("dc"), pens: pos === 4 && depth === 1 ? 1 : null, corners: pos === 3 && depth === 1 ? 1 : null, freeKicks: pos === 3 && depth === 2 ? 1 : null, x: demoExtra(rows, cost) });
      id++;
    }
  }
  const flag = (i: number, status: string, chance: number | null, news: string) => Object.assign(players[i], { status, chance, news, newsAdded: date(NEXT, -70) });
  flag(9, "d", 75, "Knock - 75% chance of playing"); flag(14, "i", 0, "Hamstring injury - Unknown return date"); flag(43, "s", 0, "Suspended until " + new Date(date(NEXT + 1)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).replace("Sept", "Sep")); flag(48, "d", null, "Illness"); flag(111, "d", 50, "Ankle injury - 50% chance of playing");
  const events = Array.from({ length: LAST }, (_, i) => ({ id: i + 1, name: `Gameweek ${i + 1}`, deadline: date(i + 1), isNext: i + 1 === NEXT, isCurrent: i + 1 === NEXT - 1, finished: i + 1 < NEXT, dataChecked: i + 1 < NEXT }));
  const snapshot = buildSnapshot({ mode: "demo", season: "Demo", now, sources: [{ name: "Invented demo data", retrievedAt: new Date(now).toISOString(), stale: false, error: null }], events, rules: DEFAULT_RULES, chips: (["wildcard", "freehit", "bboost", "3xc"] as const).flatMap((name, i) => [{ id: i * 2 + 1, name, start: name === "wildcard" || name === "freehit" ? 2 : 1, stop: 15 }, { id: i * 2 + 2, name, start: 16, stop: LAST }]), clubs, players, fixtures, history });
  memo = { day, built: { snapshot, history } }; return memo.built;
}
/** Last week's invented picks: a normal eleven with the most expensive forward as captain. */
export function demoPicked(s: Snapshot): Picked {
  const by = new Map(s.players.map((p) => [p.id, p])), l = bestXi(demoSquad(s).map(({ id }) => ({ id, pos: by.get(id)!.pos, xp: by.get(id)!.cost })), s.rules); return { gw: s.currentGw!, captainX: 2, lineup: { ...l, score: 0, base: 0 } };
}
/** A legal invented squad with one deliberately weak starter, so the comparison has something to say. */
export function demoSquad(s: Snapshot): { id: number; sell: number }[] {
  const out: Player[] = [], xp = (p: Player) => s.forecast.players[p.id].gws[s.nextGw!].xp;
  const take = (pos: Pos, ok: (p: Player) => boolean, n: number, dir = -1) => { for (const p of s.players.filter((q) => q.pos === pos && ok(q)).sort((a, b) => dir * (xp(a) - xp(b)))) { if (n === 0) return; if (out.includes(p) || out.filter((q) => q.team === p.team).length >= 3) continue; out.push(p); n--; } };
  const mid = (p: Player) => p.cost <= 58 && (p.starts ?? 0) >= 7;
  out.push(s.players[14]); // flagged forward
  take(1, mid, 2); take(2, mid, 4); take(2, (p) => p.cost <= 45, 1, 1); take(3, mid, 3); take(3, (p) => p.cost > 60, 2); take(4, (p) => (p.starts ?? 0) >= 7, 2);
  return out.map((p) => ({ id: p.id, sell: p.cost }));
}
