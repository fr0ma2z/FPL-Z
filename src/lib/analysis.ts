import type { Manager } from "./decision";
import { xpOver } from "./stats";
import { POSITIONS, type Player, type Snapshot } from "./types";

export interface Rated { id: number; xp: number; rank: number; of: number; why: string }
export interface Run { club: number; difficulty: number; games: number; owned: number[] }
export interface Analysis { strong: Rated[]; weak: Rated[]; easy: Run[]; hard: Run[]; full: Run[]; nextChips: number | null }
const PLURAL = { 1: "goalkeepers", 2: "defenders", 3: "midfielders", 4: "forwards" };
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
/** A regular is a player the model gives at least an even chance of starting. Ranks compare only regulars in the same position. */
const REGULAR = 0.5, STRONG = 0.15, WEAK = 0.5, SHAKY = 0.75;

/** What the numbers say about the 15 players owned. Every line is counted or forecast, never a judgement call by hand. */
export function analyse(s: Snapshot, m: Manager): Analysis {
  const gws = s.forecast.gws, n = gws.length, by = new Map(s.players.map((p) => [p.id, p])), own = m.squad.map((o) => by.get(o.id)).filter((p): p is Player => !!p);
  const start = (p: Player) => s.forecast.players[p.id]?.gws[gws[0]]?.pStart ?? 0, xp = (p: Player) => xpOver(s, p.id, n) ?? 0;
  const pool = Object.fromEntries(POSITIONS.map((pos) => [pos, s.players.filter((p) => p.pos === pos && p.eligible && start(p) >= REGULAR).map(xp).sort((a, b) => b - a)]));
  const rated = own.map((p) => {
    const l = pool[p.pos], rank = l.filter((x) => x > xp(p)).length + 1, of = Math.max(l.length, rank), notes: string[] = [];
    const flag = p.status !== "a" || (p.chance != null && p.chance < 100);
    if (flag) notes.push(p.news || "Flagged by FPL.");
    if (!flag && start(p) < SHAKY) notes.push(`${Math.round(start(p) * 100)}% chance of starting`);
    return { p, flag, shaky: start(p) < SHAKY, share: rank / of, r: { id: p.id, xp: xp(p), rank, of, why: [rank === 1 ? `Best of ${of} ${PLURAL[p.pos]}` : `${nth(rank)} of ${of} ${PLURAL[p.pos]}`, ...notes].join(". ") } };
  }).sort((a, b) => a.share - b.share);
  const weak = rated.filter((x) => x.flag || x.shaky || x.share > WEAK), strong = rated.filter((x) => !weak.includes(x) && x.share <= STRONG);
  const runs: Run[] = [...new Set(own.map((p) => p.team))].map((club) => {
    const d = s.fixtures.filter((f) => f.gw != null && gws.includes(f.gw)).flatMap((f) => (f.home === club ? [f.fdrHome] : f.away === club ? [f.fdrAway] : [])).filter((x): x is number => x != null);
    return { club, games: d.length, difficulty: d.length ? d.reduce((a, b) => a + b, 0) / d.length : NaN, owned: own.filter((p) => p.team === club).map((p) => p.id) };
  });
  const known = runs.filter((r) => r.games).sort((a, b) => a.difficulty - b.difficulty || b.owned.length - a.owned.length), k = Math.min(3, Math.floor(known.length / 2));
  const later = m.chips.length ? [] : s.chips.filter((c) => s.nextGw != null && c.start > s.nextGw).map((c) => c.start);
  return { strong: strong.slice(0, 5).map((x) => x.r), weak: weak.reverse().slice(0, 5).map((x) => x.r), easy: known.slice(0, k), hard: k ? known.slice(-k).reverse() : [], full: runs.filter((r) => r.owned.length >= s.rules.clubLimit), nextChips: later.length ? Math.min(...later) : null };
}
