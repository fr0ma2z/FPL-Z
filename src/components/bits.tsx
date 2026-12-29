"use client";
import type { CSSProperties, ReactNode } from "react";
import { kit, KEEPER } from "@/lib/kits";
import { CHIP_LABEL, POS_NAME, type Fixture, type Player } from "@/lib/types";
import type { Lineup } from "@/lib/lineup";
import { useApp } from "./state";
export { CHIP_LABEL };
export const money = (t: number) => `£${(t / 10).toFixed(1)}m`;
export const pt = (x: number | null | undefined) => (x == null ? "–" : x.toFixed(1));
export const signed = (x: number) => { const r = Math.abs(x) < 0.05 ? 0 : x; return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(1)}`; };
export const int = (x: number | null | undefined) => (x == null ? "–" : x.toLocaleString("en-GB"));
export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const flagged = (p: Player) => p.status !== "a" || (p.chance != null && p.chance < 100);
const STATUS: Record<string, string> = { d: "Doubtful", i: "Injured", s: "Suspended", u: "Unavailable", n: "Not available" };
export function Status({ p }: { p: Player }) { if (!flagged(p)) return null; return <span className={`tag ${p.status === "d" || p.status === "a" ? "warn" : "err"}`}>{STATUS[p.status] ?? "Doubtful"}{p.chance != null && p.chance > 0 ? ` ${p.chance}%` : ""}</span>; }
export function Name({ id, team = true }: { id: number; team?: boolean }) { const { player, club, open } = useApp(), p = player(id); if (!p) return <>Player {id}</>; return <span className="name"><button type="button" className="link" onClick={() => open(id)}>{p.name}</button>{team && <span className="muted small">{club(p.team).short} {POS_NAME[p.pos]}</span>}<Status p={p} /></span>; }
export const gamesOf = (fx: Fixture[], team: number, gw: number) => fx.filter((x) => x.gw === gw && (x.home === team || x.away === team));
export function fixtureText(fx: Fixture[], team: number, gw: number, short: (id: number) => string): string { const f = gamesOf(fx, team, gw); return f.length ? f.map((x) => `${short(x.home === team ? x.away : x.home)} ${x.home === team ? "H" : "A"}${x.kickoff ? "" : " (no date)"}`).join(", ") : "No match"; }
const HARD = ["", "very easy", "easy", "medium", "hard", "very hard"];
/** A club's match in one gameweek, coloured by FPL's own difficulty: green easy, grey medium, red hard. */
export function Fx({ team, gw, xp }: { team: number; gw: number; xp?: number }) {
  const { s, club } = useApp(), f = gamesOf(s.fixtures, team, gw), value = xp != null && <span className="fx-xp">{pt(xp)}</span>;
  if (!f.length) return <span className="fx f0"><span>–<span className="sr"> no match</span></span>{value}</span>;
  return <>{f.map((x) => { const home = x.home === team, d = (home ? x.fdrHome : x.fdrAway) ?? 3, c = club(home ? x.away : x.home); return <span key={x.id} className={`fx f${d}`} title={`${c.name} ${home ? "at home" : "away"}, ${HARD[d]}`}><span>{c.short} {home ? "H" : "A"}<span className="sr">, {HARD[d]}</span></span>{value}</span>; })}</>;
}
/** A run of gameweeks as coloured chips. */
export const Run = ({ team, gws }: { team: number; gws: number[] }) => <span className="run">{gws.map((g) => <Fx key={g} team={team} gw={g} />)}</span>;
export const Legend = () => <p className="legend small"><span className="fx f2"><span>Easy</span></span><span className="fx f3"><span>Medium</span></span><span className="fx f4"><span>Hard</span></span><span className="muted">FPL&apos;s own ratings</span></p>;
export function Seg<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) { return <div className="seg" role="group" aria-label={label} style={{ "--n": options.length, "--i": Math.max(0, options.findIndex(([v]) => v === value)) } as CSSProperties}>{options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>; }
/** A plain shirt in the club's colours. Clubs without known colours show their letters on grey. */
export function Shirt({ id }: { id?: number }) {
  const { player, club } = useApp(), p = id ? player(id) : undefined, c = p ? club(p.team).short : "", k = p?.pos === 1 && kit(c) ? KEEPER : kit(c);
  return <svg className="shirt" viewBox="0 0 48 44" aria-hidden="true" style={k ? ({ "--body": k[0], "--arm": k[1] } as CSSProperties) : undefined}><path className="arm" d="M17 3 7 7.500a3 3 0 0 0-1.600 1.700L1.800 18a1.500 1.500 0 0 0 .8 2l5.600 2.400a1.500 1.500 0 0 0 1.900-.7L12 18h24l1.900 3.700a1.500 1.500 0 0 0 1.900.7l5.600-2.400a1.500 1.500 0 0 0 .8-2l-3.600-8.800A3 3 0 0 0 41 7.500L31 3c-1.500 5-12.500 5-14 0Z" /><path className="body" d="M17 3 12 5.300v33.200a2.500 2.500 0 0 0 2.500 2.500h19a2.500 2.500 0 0 0 2.500-2.500V5.300L31 3c-1.500 5-12.500 5-14 0Z" />{p && !k && <text x="24" y="29">{c}</text>}</svg>;
}
/** Name, price and club on one line of a list, with room for anything on the right. */
export function Who({ id, sub, children }: { id: number; sub?: ReactNode; children?: ReactNode }) { const { player, club, open } = useApp(), p = player(id)!; return <><Shirt id={id} /><div className="who-text"><button type="button" className="link" onClick={() => open(id)}>{p.name}</button><span className="muted small">{sub ?? `${club(p.team).short} ${POS_NAME[p.pos]}, ${money(p.cost)}`}</span>{flagged(p) && <Status p={p} />}</div>{children}</>; }
export function Pitch({ l, gw, note, added = [], label }: { l: Lineup; gw: number; note?: (id: number) => string | null; added?: number[]; label: string }) {
  const { player, open } = useApp();
  const cell = (id: number) => { const p = player(id); if (!p) return null; const mark = id === l.captain ? "C" : id === l.vice ? "V" : "", n = note?.(id); return <button type="button" key={id} className={`pick${added.includes(id) ? " in" : ""}`} onClick={() => open(id)}><span className="kit"><Shirt id={id} />{mark && <span className="cap"><span aria-hidden="true">{mark}</span><span className="sr">{mark === "C" ? "Captain" : "Vice-captain"}</span></span>}{flagged(p) && <span className="flag"><span aria-hidden="true">!</span><span className="sr">Flagged</span></span>}</span><span className="who">{p.name}</span><span className="plate">{n ? <span className="fx fp"><span>{n}</span></span> : <Fx team={p.team} gw={gw} />}</span></button>; };
  return <section className="pitch" aria-label={label}>{([1, 2, 3, 4] as const).map((pos) => <div className="line" key={pos}>{l.xi.filter((i) => l.pos[i] === pos).map(cell)}</div>)}<div className="line bench" aria-label="Bench">{l.bench.map(cell)}</div></section>;
}
export function Table({ label, head, children, tall }: { label: string; head: ReactNode; children: ReactNode; tall?: boolean }) { return <div className={`scroll${tall ? " tall" : ""}`} role="region" aria-label={label} tabIndex={0}><table><thead><tr>{head}</tr></thead><tbody>{children}</tbody></table></div>; }
export function Back({ to, children }: { to: string; children: ReactNode }) { const { go } = useApp(); return <button type="button" className="back" onClick={() => go(to)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14.500 5-7 7 7 7" /></svg>{children}</button>; }
/** A row that opens another screen. */
export function Door({ to, title, sub }: { to: string; title: string; sub: string }) { const { go } = useApp(); return <button type="button" className="door" onClick={() => go(to)}><span><b>{title}</b><span className="muted small">{sub}</span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9.500 5 7 7-7 7" /></svg></button>; }
