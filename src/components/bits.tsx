"use client";
import type { CSSProperties, ReactNode } from "react";
import { CHIP_LABEL, POS_NAME, type Fixture, type Player } from "@/lib/types";
import type { Lineup } from "@/lib/lineup";
import { useApp } from "./state";
export { CHIP_LABEL };
export const money = (t: number) => `£${(t / 10).toFixed(1)}m`;
export const pt = (x: number | null | undefined) => (x == null ? "–" : x.toFixed(1));
export const signed = (x: number) => { const r = Math.abs(x) < 0.05 ? 0 : x; return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(1)}`; };
export const int = (x: number | null | undefined) => (x == null ? "–" : x.toLocaleString("en-GB"));
export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
export const flagged = (p: Player) => p.status !== "a" || (p.chance != null && p.chance < 100);
const STATUS: Record<string, string> = { d: "Doubtful", i: "Injured", s: "Suspended", u: "Unavailable", n: "Not available" };
export function Status({ p }: { p: Player }) { if (!flagged(p)) return null; return <span className={`tag ${p.status === "d" || p.status === "a" ? "warn" : "err"}`}>{STATUS[p.status] ?? "Doubtful"}{p.chance != null && p.chance > 0 ? ` ${p.chance}%` : ""}</span>; }
export function Name({ id, team = true }: { id: number; team?: boolean }) { const { player, club, open } = useApp(), p = player(id); if (!p) return <>Player {id}</>; return <span className="name"><button type="button" className="link" onClick={() => open(id)}>{p.name}</button>{team && <span className="muted small">{club(p.team).short} {POS_NAME[p.pos]}</span>}<Status p={p} /></span>; }
export function fixtureText(fx: Fixture[], team: number, gw: number, short: (id: number) => string): string { const f = fx.filter((x) => x.gw === gw && (x.home === team || x.away === team)); return f.length ? f.map((x) => `${short(x.home === team ? x.away : x.home)} ${x.home === team ? "H" : "A"}${x.kickoff ? "" : " (no date)"}`).join(", ") : "No match"; }
export function Seg<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) { return <div className="seg" role="group" aria-label={label} style={{ "--n": options.length, "--i": Math.max(0, options.findIndex(([v]) => v === value)) } as CSSProperties}>{options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>; }
/** A plain shirt with the club's letters. The filled one means this player is the change. */
export function Shirt({ id, on }: { id?: number; on?: boolean }) { const { player, club } = useApp(), p = id ? player(id) : undefined; return <svg className={`shirt${on ? " on" : ""}${p?.pos === 1 ? " gk" : ""}`} viewBox="0 0 48 44" aria-hidden="true"><path d="M17 3 7 7.5a3 3 0 0 0-1.6 1.7L1.8 18a1.5 1.5 0 0 0 .8 2l5.6 2.4a1.5 1.5 0 0 0 1.9-.7L12 18v20.5A2.5 2.5 0 0 0 14.500 41h19a2.500 2.500 0 0 0 2.500-2.500V18l1.900 3.700a1.500 1.500 0 0 0 1.900.7l5.600-2.400a1.500 1.500 0 0 0 .8-2l-3.600-8.800A3 3 0 0 0 41 7.500L31 3c-1.500 5-12.500 5-14 0Z" />{p && <text x="24" y="29">{club(p.team).short}</text>}</svg>; }
export function Pitch({ l, xp, added = [], label }: { l: Lineup; xp: (id: number) => number | string | null; added?: number[]; label: string }) {
  const { player, open } = useApp();
  const cell = (id: number) => { const p = player(id); if (!p) return null; const mark = id === l.captain ? "C" : id === l.vice ? "V" : ""; return <button type="button" key={id} className="pick" onClick={() => open(id)}><span className="kit"><Shirt id={id} on={added.includes(id)} />{mark && <span className="cap"><span aria-hidden="true">{mark}</span><span className="sr">{mark === "C" ? "Captain" : "Vice-captain"}</span></span>}</span><span className="who">{p.name}</span>{(() => { const x = xp(id); return typeof x === "string" ? <span className="game">{x}</span> : <span className="xp num">{pt(x)}</span>; })()}{flagged(p) && <Status p={p} />}</button>; };
  return <section className="pitch" aria-label={label}>{([1, 2, 3, 4] as const).map((pos) => <div className="line" key={pos}>{l.xi.filter((i) => l.pos[i] === pos).map(cell)}</div>)}<div className="line bench" aria-label="Bench">{l.bench.map(cell)}</div></section>;
}
export function Table({ label, head, children, tall }: { label: string; head: ReactNode; children: ReactNode; tall?: boolean }) { return <div className={`scroll${tall ? " tall" : ""}`} role="region" aria-label={label} tabIndex={0}><table><thead><tr>{head}</tr></thead><tbody>{children}</tbody></table></div>; }
