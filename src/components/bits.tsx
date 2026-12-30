"use client";
import type { CSSProperties, ReactNode } from "react";
import { collar, kit, KEEPER, type Kit } from "@/lib/kits";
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
/** The shirt, drawn once at 100 by 92: body, two sleeves, the inside of the collar and the cuffs. */
const BODY = "M37 9C41 19.500 59 19.500 63 9L73 13.200C70.500 21 71 29 73.500 36 72.600 52 73 68 74.500 82.300 74.700 84.500 73.600 85.700 71.800 86 57 88.500 43 88.500 28.200 86 26.400 85.700 25.300 84.500 25.500 82.300 27 68 27.400 52 26.500 36 29 29 29.500 21 27 13.200Z", NECK = "M37 9C41 19.500 59 19.500 63 9 59 5.600 41 5.600 37 9Z";
const LEFT = "M27 13.200C21.500 15.200 18 18.500 15.600 23L5 42.200C4.200 43.700 4.600 45.200 6.100 46L16.200 51.300C17.700 52.100 19.200 51.700 20.100 50.300L26.700 40.500 26.500 36C29 29 29.500 21 27 13.200Z", RIGHT = "M73 13.200C78.500 15.200 82 18.500 84.400 23L95 42.200C95.800 43.700 95.400 45.200 93.900 46L83.800 51.300C82.300 52.100 80.800 51.700 79.900 50.300L73.300 40.500 73.500 36C71 29 70.500 21 73 13.200Z";
const CUFFS = "M5 42.200C4.200 43.700 4.600 45.200 6.100 46L16.200 51.300C17.700 52.100 19.200 51.700 20.100 50.300L21.900 47.600 6.800 39ZM95 42.200C95.800 43.700 95.400 45.200 93.900 46L83.800 51.300C82.300 52.100 80.800 51.700 79.900 50.300L78.100 47.600 93.200 39Z";
const STRIPES = "M32.900 0h6.850v92h-6.850zM46.600 0h6.850v92h-6.850zM60.300 0h6.850v92h-6.850z";
const Fade = ({ id, stops, ...at }: { id: string; stops: [number, string, number][]; x1: number; x2: number; y1: number; y2: number }) => <linearGradient id={id} gradientUnits="userSpaceOnUse" {...at}>{stops.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}</linearGradient>;
/** The light, the folds and the shadow every shirt shares. Drawn once per page and reused, so fifteen shirts stay cheap. */
export const Cloth = () => <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}><defs>
  <clipPath id="cloth"><path d={BODY} /></clipPath>
  <Fade id="round" x1={26} x2={74} y1={0} y2={0} stops={[[0, "#000", 0.2], [0.2, "#000", 0.02], [0.38, "#fff", 0.13], [0.62, "#fff", 0], [1, "#000", 0.22]]} /><Fade id="fall" x1={0} x2={0} y1={9} y2={87} stops={[[0, "#fff", 0.2], [0.35, "#fff", 0], [0.75, "#000", 0], [1, "#000", 0.16]]} />
  <Fade id="arm-l" x1={7} x2={28} y1={30} y2={38} stops={[[0, "#fff", 0.16], [0.55, "#000", 0], [1, "#000", 0.26]]} /><Fade id="arm-r" x1={93} x2={72} y1={30} y2={38} stops={[[0, "#000", 0.08], [0.55, "#000", 0.05], [1, "#000", 0.3]]} />
  <radialGradient id="ground"><stop offset="0" stopOpacity="0.38" /><stop offset="0.6" stopOpacity="0.14" /><stop offset="1" stopOpacity="0" /></radialGradient><filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.3" /></filter>
  <g id="shade"><path fill="url(#arm-l)" d={LEFT} /><path fill="url(#arm-r)" d={RIGHT} /><path opacity="0.07" d={CUFFS} /><path fill="url(#round)" d={BODY} /><path fill="url(#fall)" d={BODY} /><g clipPath="url(#cloth)"><g filter="url(#soft)" fill="none" stroke="#000" strokeLinecap="round"><path strokeOpacity="0.17" strokeWidth="2.400" d="M27 39C30 45 34 49 40 52M73 39C70 45 67 48 62 50" /><path strokeOpacity="0.1" strokeWidth="2.200" d="M30 84C32 74 36 66 43 61M70 84C69 76 66 70 60 66" /></g></g></g>
  <g id="seam" fill="none" stroke="#000"><path strokeOpacity="0.16" strokeWidth="0.800" d="M39.500 10.500C43 18 57 18 60.500 10.500M36.300 9.600C40.500 22.300 59.500 22.300 63.700 9.600" /><path strokeOpacity="0.1" strokeWidth="0.800" d={BODY + LEFT + RIGHT} /></g></defs></svg>;
/** A plain shirt in two or three colours, with letters on it only when the club's colours are unknown. */
export const Jersey = ({ k, text, className = "" }: { k: Kit | null; text?: string; className?: string }) => { const [body, arms, stripe] = k ?? ["var(--cloth)", "var(--cloth)"]; return <svg className={`shirt ${className}`} viewBox="0 0 100 92" aria-hidden="true"><ellipse cx="50" cy="87.500" rx="33" ry="5" fill="url(#ground)" /><path fill={arms} d={LEFT + RIGHT} /><path fill={body} d={NECK} /><path opacity="0.42" d={NECK} /><path fill={body} d={BODY} />{stripe && <path fill={stripe} clipPath="url(#cloth)" d={STRIPES} />}<use href="#shade" /><path fill="none" stroke={k ? collar(k) : body} strokeWidth="3" d="M37.600 9.800C41.500 20.200 58.500 20.200 62.400 9.800" /><use href="#seam" />{text && <text x="50" y="52">{text}</text>}</svg>; };
export function Shirt({ id, off }: { id: number; off?: boolean }) { const { player, club } = useApp(), p = player(id), c = club(p.team).short, k = kit(c); return <Jersey k={p.pos === 1 && k ? KEEPER : k} text={k ? undefined : c} className={off ? "off" : ""} />; }
export const Arm = ({ l, id }: { l: Lineup; id: number }) => (id === l.captain ? <span className="c" role="img" aria-label="Captain">C</span> : id === l.vice ? <span className="c v" role="img" aria-label="Vice-captain">V</span> : null);
export const Warn = ({ p }: { p: Player }) => (flagged(p) ? <span className="c warn" role="img" aria-label={status(p)} title={p.news || status(p)}>!</span> : null);
/** A player on one line. Opens the full profile. */
export function Row({ id, children, sub, marks, className = "", fresh, go }: { id: number; children?: ReactNode; sub?: ReactNode; marks?: ReactNode; className?: string; fresh?: boolean; go?: () => void }) {
  const { player } = useApp(), p = player(id), name = <b className={`cut${fresh ? " blue" : ""}`}>{p.name}</b>;
  return <button type="button" className={`li ${className}`} onClick={go ?? (() => nav({ player: id }))}><Shirt id={id} />{sub ? <span className="grow">{name}<span className="two">{sub}</span></span> : name}{marks}<Warn p={p} />{children && <span className="end">{children}</span>}</button>;
}
/** The fifteen, goalkeeper first, then the bench. */
export function Squad({ l, end, fresh = [] }: { l: Lineup; end: (id: number) => ReactNode; fresh?: number[] }) {
  const { player } = useApp(), row = (id: number) => <li key={id}><Row id={id} fresh={fresh.includes(id)} marks={<Arm l={l} id={id} />}>{end(id)}</Row></li>;
  return <><ul className="squad">{[...l.xi].sort((a, b) => player(a).pos - player(b).pos).map(row)}</ul><h2>Bench</h2><ul className="squad">{l.bench.map(row)}</ul></>;
}
export const Swap = ({ out, into }: { out: string; into: string }) => <b className="move">{out}<Icon name="arrow" label="to" />{into}</b>;
export function Seg<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) { return <div className={options.length > 4 ? "seg tight" : "seg"} role="group" aria-label={label} style={{ "--n": options.length, "--i": Math.max(0, options.findIndex(([v]) => v === value)) } as CSSProperties}>{options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>; }
export const HORIZONS: [number, string][] = [[1, "1"], [3, "3"], [5, "5"]];
/** A row that leads somewhere. */
export const Door = ({ title, sub, onClick, last }: { title: ReactNode; sub?: ReactNode; onClick: () => void; last?: boolean }) => <button type="button" className={`li tall${last ? " last" : ""}`} onClick={onClick}><span className="grow"><b>{title}</b>{sub && <span className="two">{sub}</span>}</span><Icon name="go" /></button>;
export const Trio = ({ items, words }: { items: [string, ReactNode][]; words?: boolean }) => <dl className={words ? "trio words" : "trio"}>{items.map(([k, v]) => <div key={k}><dd><b>{v}</b></dd><dt><span className="two">{k}</span></dt></div>)}</dl>;
export function Table({ label, head, children, fit, tall }: { label: string; head: ReactNode; children: ReactNode; fit?: boolean; tall?: boolean }) { return <div className={`scroll${tall ? " big-table" : ""}`} role="region" aria-label={label} tabIndex={0}><table className={fit ? "fit" : undefined}><thead><tr>{head}</tr></thead><tbody>{children}</tbody></table></div>; }
export const Bones = ({ n = 6, label }: { n?: number; label: string }) => <div role="status"><span className="sr">{label}</span>{Array.from({ length: n }, (_, i) => <div className="li" key={i} aria-hidden="true"><span className="bone" /><span className="bone" style={{ width: `${46 - (i % 3) * 9}%` }} /></div>)}</div>;
