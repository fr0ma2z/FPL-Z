import { Picks } from "./fpl-schema";
import { chipsLeft } from "./normalize";
import type { z } from "zod";
import type { Picked } from "./decision";
import type { Snapshot } from "./types";
/** The team exactly as FPL published it: first eleven, bench order, captain and vice. Null if FPL left any of that out. */
export function readPicked(p: z.infer<typeof Picks>, gw: number, s: Snapshot): Picked | null {
  const by = new Map(s.players.map((x) => [x.id, x.pos])), l = [...p.picks].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)), c = l.find((x) => x.is_captain), v = l.find((x) => x.is_vice_captain);
  if (l.length !== 15 || !c || !v || l.some((x) => !by.has(x.element) || x.position == null)) return null;
  const ids = l.map((x) => x.element); return { gw, captainX: Math.max(2, c.multiplier ?? 2), lineup: { xi: ids.slice(0, 11), bench: ids.slice(11), captain: c.element, vice: v.element, score: 0, base: 0, pos: Object.fromEntries(ids.map((i) => [i, by.get(i)!])) } };
}
export interface PastedPicks { gw: number; freeHitSkipped: boolean; squad: { id: number; sell: number; sellEstimated: boolean }[]; bank: number | null; free: null; chips: string[]; picked: Picked | null; notes: string[] }
/** Reads the text of FPL's public picks page, for places that cannot reach FPL. Selling prices, free transfers and used chips are not in it. */
export function readPicks(text: string, gw: number, s: Snapshot): PastedPicks | { error: string; freeHit?: boolean } {
  let j: unknown; try { j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); } catch { return { error: "That is not the whole page. Select all the text on the FPL page, copy it and paste it here." }; }
  const r = Picks.safeParse(j); if (!r.success) return { error: "That text has no picks in it. Copy everything from the page the button opens." };
  if (r.data.active_chip === "freehit") return { freeHit: true, error: `You played a Free Hit in Gameweek ${gw}, so those picks were for one week only. Open the Gameweek ${gw - 1} picks below and paste those instead.` };
  const by = new Map(s.players.map((p) => [p.id, p])), ids = [...new Set(r.data.picks.map((x) => x.element))]; if (ids.length !== 15 || ids.some((i) => !by.has(i))) return { error: "Those picks are not a full squad from this season." };
  return { gw, freeHitSkipped: false, squad: ids.map((id) => ({ id, sell: by.get(id)!.cost!, sellEstimated: true })), bank: r.data.entry_history?.bank ?? null, free: null, chips: s.nextGw ? chipsLeft(s.chips, [], s.nextGw) : [], picked: readPicked(r.data, gw, s), notes: [] };
}
/** A legal squad of the most-owned fit players, so the test page can be tried without a team. */
export function popularSquad(s: Snapshot, budget = 1000): { id: number; sell: number }[] {
  const need = { 1: 2, 2: 5, 3: 5, 4: 3 }, clubs = new Map<number, number>(), out: { id: number; sell: number }[] = []; let left = budget;
  const pool = s.players.filter((p) => p.eligible && p.status === "a" && p.cost != null), floor = (pos: 1 | 2 | 3 | 4) => Math.min(...pool.filter((p) => p.pos === pos && (p.minutes ?? 0) > 500).map((p) => p.cost!)) + 2;
  const min = { 1: floor(1), 2: floor(2), 3: floor(3), 4: floor(4) }, rest = () => ([1, 2, 3, 4] as const).reduce((a, k) => a + need[k] * min[k], 0);
  for (const p of [...pool].sort((a, b) => (b.owned ?? 0) - (a.owned ?? 0))) { if (!need[p.pos] || (clubs.get(p.team) ?? 0) >= 3) continue; if (left - p.cost! < rest() - min[p.pos]) continue; need[p.pos]--; clubs.set(p.team, (clubs.get(p.team) ?? 0) + 1); left -= p.cost!; out.push({ id: p.id, sell: p.cost! }); }
  return out;
}
/** Reads an FPL team ID from a pasted link or a plain number. */
export function parseEntry(text: string): { id: number } | { error: string } {
  let t = text.trim(); if (!t) return { error: "Paste your FPL team link." }; try { t = decodeURIComponent(t); } catch { /* a stray % is not an encoded link */ }
  if (/draft\.premierleague/i.test(t)) return { error: "That is an FPL Draft link. FPL Z works with the main Fantasy Premier League game." };
  const m = /^(?:(?:my\s+)?(?:team\s+)?id\s*[:#]?\s*|#)?(\d{1,10})$/i.exec(t.replace(/(?<=\d)[,. ](?=\d{3}\b)/g, "")) ?? /(?:^|\/)entry\/(\d{1,10})(?:[/?#]|$)/i.exec(t), id = m ? Number(m[1]) : 0;
  if (id > 0) return { id };
  if (/premierleague\.com/i.test(t) && !/leagues?\//i.test(t)) return { error: "That page has no team number in its address. On the FPL website, tap Points, then copy the address of that page." };
  if (/leagues?\//i.test(t)) return { error: "That is a league link. Open the Points page on the FPL site and copy that link." };
  return { error: "No team number found. The link looks like fantasy.premierleague.com/entry/123456/event/18." };
}
