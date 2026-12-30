"use client";
import type { CSSProperties, ReactNode } from "react";
import { kit, KEEPER } from "@/lib/kits";
import type { Lineup } from "@/lib/lineup";
import type { Fixture, Player } from "@/lib/types";
import { nav } from "./nav";
import { Icon } from "./shell";
import { useApp } from "./state";
export const money = (t: number) => `£${(t / 10).toFixed(1)}m`;
export const pt = (x: number | null | undefined) => (x == null ? "–" : x.toFixed(1));
export const signed = (x: number, dp = 1) => { const r = Number(Math.abs(x).toFixed(dp)) === 0 ? 0 : x; return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(dp)}`; };
export const int = (x: number | null | undefined) => (x == null ? "–" : x.toLocaleString("en-GB"));
export const pct = (x: number) => `${Math.round(x * 100)}%`;
const WORD = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export const word = (n: number) => WORD[n] ?? String(n);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "the next gameweek", "the next five gameweeks" */
export const ahead = (n: number) => (n === 1 ? "the next gameweek" : `the next ${word(n)} gameweeks`);
export const list = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
export const flagged = (p: Player) => p.status !== "a" || (p.chance != null && p.chance < 100);
const STATUS: Record<string, string> = { d: "Doubtful", i: "Injured", s: "Suspended", u: "Unavailable", n: "Not available" };
export const status = (p: Player) => `${STATUS[p.status] ?? "Doubtful"}${p.chance ? `, ${p.chance}% chance of playing` : ""}`;
export const POSITION = { 1: "Goalkeeper", 2: "Defender", 3: "Midfielder", 4: "Forward" } as const;
export const fold = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ø/gi, "o").replace(/ß/g, "ss").replace(/đ/gi, "d").toLowerCase();
export const gamesOf = (fx: Fixture[], team: number, gw: number) => fx.filter((x) => x.gw === gw && (x.home === team || x.away === team));

const HARD = ["", "very easy", "easy", "medium", "hard", "very hard"];
/** A club's match in one gameweek, coloured by FPL's own difficulty: green easy, gray medium, red hard. */
export function Fx({ team, gw, left }: { team: number; gw: number; /** Only matches that have not started. */ left?: boolean }) {
  const { s, club } = useApp(), f = gamesOf(s.fixtures, team, gw).filter((x) => !left || !x.started);
  if (!f.length) return left ? null : <span className="fx f0">Blank</span>;
  return <>{f.map((x) => { const home = x.home === team, d = (home ? x.fdrHome : x.fdrAway) ?? 3, c = club(home ? x.away : x.home); return <span key={x.id} className={`fx f${d}`} title={`${c.name} ${home ? "at home" : "away"}, ${HARD[d]}`}>{c.short} {home ? "H" : "A"}<span className="sr">, {HARD[d]}</span></span>; })}</>;
}
export const Chips = ({ team, gws }: { team: number; gws: number[] }) => <span className="chips">{gws.map((g) => <span key={g}><Fx team={team} gw={g} /></span>)}</span>;
/** One player's next matches with the points expected from them. */
export function Run({ id, gws, note }: { id: number; gws: number[]; note?: string }) {
  const { player, xp } = useApp(), p = player(id), sum = gws.reduce((a, g) => a + xp(id, g), 0);
  return <button type="button" className="run" onClick={() => nav({ player: id })}><span className="pair"><b>{p.name}</b><span className="two num">{note ?? `${sum.toFixed(0)} points expected`}</span></span><Chips team={p.team} gws={gws} /></button>;
}
const BODY = "M22 5c3 5.500 17 5.500 20 0l6 2.700V52a3.500 3.500 0 0 1-3.500 3.500h-25A3.500 3.500 0 0 1 16 52V7.700Z", ARMS = "M22 5 11 9.600a6 6 0 0 0-3.300 3.200L2.500 25.300a2.200 2.200 0 0 0 1.200 2.900l7.200 2.900a2.200 2.200 0 0 0 2.800-1.200L16 24.500V7.700ZM42 5l11 4.600a6 6 0 0 1 3.300 3.200l5.200 12.500a2.200 2.200 0 0 1-1.200 2.900l-7.200 2.900a2.200 2.200 0 0 1-2.800-1.200L48 24.500V7.700Z";
/** The shape and the light every shirt shares. Drawn once per page. */
export const Cloth = () => <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}><defs><clipPath id="cloth"><path d={BODY} /></clipPath><linearGradient id="light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.14" /><stop offset="1" stopColor="#000" stopOpacity="0.14" /></linearGradient></defs></svg>;
/** A plain shirt in the club's colours. Clubs without known colours show their letters. */
export function Shirt({ id, off }: { id: number; off?: boolean }) {
  const { player, club } = useApp(), p = player(id), c = club(p.team).short, k = p.pos === 1 && kit(c) ? KEEPER : kit(c);
  return <svg className={off ? "shirt off" : "shirt"} viewBox="0 3 64 54" aria-hidden="true"><path fill={k?.[1] ?? "var(--cloth)"} d={ARMS} /><path fill={k?.[0] ?? "var(--cloth)"} d={BODY} />{k?.[2] && <path fill={k[2]} clipPath="url(#cloth)" d="M20.600 0h4.600v60h-4.600zM29.700 0h4.600v60h-4.600zM38.800 0h4.600v60h-4.600z" />}<path fill="url(#light)" d={BODY + ARMS} /><path className="edge" d={BODY + ARMS} />{!k && <text x="32" y="36">{c}</text>}</svg>;
}
export const Arm = ({ l, id }: { l: Lineup; id: number }) => (id === l.captain ? <span className="c" role="img" aria-label="Captain">C</span> : id === l.vice ? <span className="c v" role="img" aria-label="Vice-captain">V</span> : null);
export const Warn = ({ p }: { p: Player }) => (flagged(p) ? <span className="c warn" role="img" aria-label={status(p)} title={p.news || status(p)}>!</span> : null);
/** A player on one line. Opens the full profile. */
export function Row({ id, children, sub, marks, className = "", fresh }: { id: number; children?: ReactNode; sub?: ReactNode; marks?: ReactNode; className?: string; fresh?: boolean }) {
  const { player } = useApp(), p = player(id), name = <b className={`cut${fresh ? " blue" : ""}`}>{p.name}</b>;
  return <button type="button" className={`li ${className}`} onClick={() => nav({ player: id })}><Shirt id={id} />{sub ? <span className="grow">{name}<span className="two">{sub}</span></span> : name}{marks}<Warn p={p} />{children && <span className="end">{children}</span>}</button>;
}
/** The fifteen, goalkeeper first, then the bench. */
export function Squad({ l, end, fresh = [] }: { l: Lineup; end: (id: number) => ReactNode; fresh?: number[] }) {
  const { player } = useApp(), row = (id: number) => <li key={id}><Row id={id} fresh={fresh.includes(id)} marks={<Arm l={l} id={id} />}>{end(id)}</Row></li>;
  return <><ul className="squad">{[...l.xi].sort((a, b) => player(a).pos - player(b).pos).map(row)}</ul><h2>Bench</h2><ul className="squad">{l.bench.map(row)}</ul></>;
}
export const Swap = ({ out, into }: { out: string; into: string }) => <b className="move">{out}<Icon name="arrow" label="to" />{into}</b>;
export function Seg<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) { return <div className="seg" role="group" aria-label={label} style={{ "--n": options.length, "--i": Math.max(0, options.findIndex(([v]) => v === value)) } as CSSProperties}>{options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>; }
export const HORIZONS: [number, string][] = [[1, "1"], [3, "3"], [5, "5"]];
/** A row that leads somewhere. */
export const Door = ({ title, sub, onClick, last }: { title: ReactNode; sub?: ReactNode; onClick: () => void; last?: boolean }) => <button type="button" className={`li tall${last ? " last" : ""}`} onClick={onClick}><span className="grow"><b>{title}</b>{sub && <span className="two">{sub}</span>}</span><Icon name="go" /></button>;
export const Trio = ({ items, words }: { items: [string, ReactNode][]; words?: boolean }) => <dl className={words ? "trio words" : "trio"}>{items.map(([k, v]) => <div key={k}><dd><b>{v}</b></dd><dt><span className="two">{k}</span></dt></div>)}</dl>;
export function Table({ label, head, children, fit, tall }: { label: string; head: ReactNode; children: ReactNode; fit?: boolean; tall?: boolean }) { return <div className={`scroll${tall ? " big-table" : ""}`} role="region" aria-label={label} tabIndex={0}><table className={fit ? "fit" : undefined}><thead><tr>{head}</tr></thead><tbody>{children}</tbody></table></div>; }
export const Bones = ({ n = 6, label }: { n?: number; label: string }) => <div role="status"><span className="sr">{label}</span>{Array.from({ length: n }, (_, i) => <div className="li" key={i} aria-hidden="true"><span className="bone" /><span className="bone" style={{ width: `${46 - (i % 3) * 9}%` }} /></div>)}</div>;
