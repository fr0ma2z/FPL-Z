"use client";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Body, ClubDetail, Detail, How, Rate, RateKey, Shot } from "@/lib/detail";
import { density } from "@/lib/heat";
import type { HistRow } from "@/lib/types";
import { Bones, list, pct, plural, POSITION, Table, Trio } from "./bits";
import { useApp } from "./state";

type Loaded<T> = T | "failed" | null;
/** Match details, loaded when somebody first opens a tab that shows them. */
function useFile<T>(path: string, on: boolean): Loaded<T> {
  const { mode } = useApp(), [got, setGot] = useState<{ path: string; d: T | "failed" } | null>(null), d = got?.path === path ? got.d : null, go = on && d == null;
  useEffect(() => { if (!go) return; let live = true; fetch(`${path}?mode=${mode}`).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((x) => { if (live) setGot({ path, d: x ?? "failed" }); }, () => { if (live) setGot({ path, d: "failed" }); }); return () => { live = false; }; }, [path, mode, go]);
  return d;
}
export const useDetail = (id: number, on: boolean) => useFile<Detail>(`/api/detail/${id}`, on);
export const useClubDetail = (id: number, on: boolean) => useFile<ClubDetail>(`/api/club/${id}`, on);
export const Wait = ({ d }: { d: unknown }) => (d === "failed" ? <p className="note">The match details are not available right now.</p> : <Bones n={6} label="Loading match details" />);
export const nth = (n: number) => { const t = n % 100, u = n % 10; return `${n}${t > 10 && t < 14 ? "th" : u === 1 ? "st" : u === 2 ? "nd" : u === 3 ? "rd" : "th"}`; };

/** A picture you can run a finger, a mouse or the arrow keys along. It reads as a slider over its marks. */
function useScrub(n: number, label: string, find: (x: number, y: number) => number | null, say: (i: number) => string, /** When the stops fill an area, how many are in a row, how far one key press goes, and where it starts. */ area?: { row: number; step: number; start: number }) {
  const [on, setOn] = useState<number | null>(null), at = (e: PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); setOn(find((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)); };
  const walk = (i: number, right: number, down: number) => { const { row, step } = area!, to = (v: number, end: number) => Math.min(end, Math.max(0, v)); return to(Math.floor(i / row) + down * step, n / row - 1) * row + to((i % row) + right * step, row - 1); };
  const key = (e: KeyboardEvent) => { const go = area && { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (go) { e.preventDefault(); setOn(on == null ? area.start : walk(on, go[0], go[1])); return; } const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (e.key === "Home" || e.key === "End") { e.preventDefault(); setOn(e.key === "Home" ? 0 : n - 1); } else if (by) { e.preventDefault(); setOn(on == null ? (by > 0 ? 0 : n - 1) : Math.min(n - 1, Math.max(0, on + by))); } };
  return [on, { role: "slider", tabIndex: 0, "aria-label": label, "aria-valuemin": 1, "aria-valuemax": n, "aria-valuenow": (on ?? 0) + 1, "aria-valuetext": on == null ? "None chosen" : say(on), onPointerDown: at, onPointerMove: at, onPointerLeave: (e: PointerEvent) => { if (e.pointerType === "mouse") setOn(null); }, onKeyDown: key, onBlur: () => setOn(null) }] as const;
}
/** The line over a picture. It holds the answer, and the details of a mark while one is touched. */
const Say = ({ title, sub }: { title: string; sub: string }) => <div className="say"><h2>{title}</h2><p className="two">{sub}</p></div>;

export const END: Record<Shot["end"], string> = { goal: "Goal", save: "Saved", post: "Hit the post", block: "Blocked", miss: "Off target" }, WITH: Record<Body, string> = { right: "right foot", left: "left foot", head: "header", other: "other" };
const HOW: Record<How, string> = { open: "Open play", set: "Set pieces", fast: "Counter-attacks", pen: "Penalties" };
/** The end under attack, goal at the top: the middle 54 of the 68 metres and 31 metres out. The few shots from further away stand on the edge. */
const SEEN = 31, TOP = 3, SIDE = 7, ACROSS = 54, keep = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const LINES = <><path className="lines" d="M0 0H68M13.840 0V16.500H54.160V0M24.840 0V5.500H43.160V0M26.690 16.500A9.150 9.150 0 0 0 41.310 16.500M30.340 0V-2H37.660V0" /><circle className="spot" cx="34" cy="11" r="0.350" /></>, FRAME = `${SIDE} ${-TOP} ${ACROSS} ${SEEN + TOP}`;
const cx = (s: Shot) => keep(s.wide, SIDE + 1.6, SIDE + ACROSS - 1.6), cy = (s: Shot) => keep(s.deep, 0.6, SEEN - 1.6), size = (s: Shot) => 0.7 + 1.05 * Math.sqrt(s.xg);
/** Every shot of one player. */
function ShotMap({ shots: list, title, sub, what, when }: { shots: Shot[]; title: string; sub: string; what: (x: Shot) => string; when: (x: Shot) => string }) {
  const [on, scrub] = useScrub(list.length, "Shots in the order they were taken", (px, py) => { let best = 5, i = -1; list.forEach((x, k) => { const far = Math.hypot(cx(x) - px * ACROSS - SIDE, cy(x) - py * (SEEN + TOP) + TOP) - size(x) * 0.6; if (far < best) { best = far; i = k; } }); return i < 0 ? null : i; }, (i) => `${what(list[i])}, ${when(list[i])}`);
  const now = on == null ? null : list[on], order = list.map((x, i) => ({ x, i })).sort((a, b) => Number(a.i === on) - Number(b.i === on) || Number(a.x.end === "goal") - Number(b.x.end === "goal") || b.x.xg - a.x.xg);
  return <><Say title={now ? what(now) : title} sub={now ? when(now) : sub} />
    <div className={`map${now ? " on" : ""}`} {...scrub}><svg viewBox={FRAME} aria-hidden="true">{LINES}{order.map(({ x, i }) => <circle key={i} className={`shot${x.end === "goal" ? " goal" : ""}${i === on ? " now" : ""}`} cx={cx(x)} cy={cy(x)} r={size(x)} />)}</svg></div>
    <p className="key two"><span><i className="goal" />Goal</span><span><i />No goal</span><span>Bigger is a better chance</span></p></>;
}
/** The hundreds of shots of a club as heat, with the goals on top. A finger on the pitch counts what lies within a few metres of it. */
const FINE = 2, HOT = 0.68, LENS = 4;
export function HeatMap({ shots: list, title, sub, more }: { shots: Shot[]; title: string; sub: string; /** What to add about the shots under the finger. */ more?: (near: Shot[]) => string }) {
  const paper = useRef<HTMLCanvasElement>(null), near = (i: number) => list.filter((x) => Math.hypot(cx(x) - SIDE - (i % ACROSS) - 0.5, cy(x) - Math.floor(i / ACROSS) - 0.5) <= LENS), goals = (l: Shot[]) => l.filter((x) => x.end === "goal");
  useEffect(() => { const c = paper.current, g = c?.getContext("2d"); if (!c || !g) return; const [r, gr, b] = (getComputedStyle(c).color.match(/[\d.]+/g) ?? []).map(Number), pic = g.createImageData(c.width, c.height); density(list.map((x) => [(cx(x) - SIDE) * FINE, (cy(x) + TOP) * FINE]), c.width, c.height, 5 * FINE).forEach((v, i) => pic.data.set([r, gr, b, 255 * HOT * v ** 0.8], i * 4)); g.putImageData(pic, 0, 0); }, [list]);
  const count = (l: Shot[]) => (l.length ? `${plural(l.length, "shot")} from here${goals(l).length ? `, ${plural(goals(l).length, "goal")}` : ""}` : "No shots from here"), rest = (l: Shot[]) => `${pct(l.length / list.length)} of all, ${l.reduce((a, x) => a + x.xg, 0).toFixed(1)} xG${more?.(l) ?? ""}`;
  const [on, scrub] = useScrub(ACROSS * SEEN, "Places on the pitch", (px, py) => { const y = py * (SEEN + TOP) - TOP; return y < -1 ? null : Math.floor(keep(y, 0, SEEN - 1)) * ACROSS + Math.floor(keep(px * ACROSS, 0, ACROSS - 1)); }, (i) => { const l = near(i); return `${Math.floor(i / ACROSS)} metres out, ${count(l)}${l.length ? `, ${rest(l)}` : ""}`; }, { row: ACROSS, step: 3, start: 11 * ACROSS + 27 }), now = on == null ? null : near(on);
  return <><Say title={now ? count(now) : title} sub={now?.length ? rest(now) : sub} />
    <div className="map heat" {...scrub}><canvas ref={paper} width={ACROSS * FINE} height={(SEEN + TOP) * FINE} aria-hidden="true" /><svg viewBox={FRAME} aria-hidden="true">{LINES}{goals(list).map((x, i) => <circle key={i} className="shot goal" cx={cx(x)} cy={cy(x)} r="0.850" />)}<circle className="lens" r={LENS} style={on == null ? undefined : { transform: `translate(${SIDE + (on % ACROSS) + 0.5}px, ${Math.floor(on / ACROSS) + 0.5}px)`, opacity: 1 }} /></svg></div>
    <p className="key two"><span><i className="goal" />Goal</span><span><i className="ramp" />The brighter, the more shots</span></p></>;
}
export const goalsFrom = (goals: number, shots: number) => `${plural(goals, "goal")} from ${plural(shots, "shot")}`;
/** The gameweeks his club has played since the details stop. They follow some hours after a match. */
export const Late = ({ team, last }: { team: number; last: number }) => { const { s } = useApp(), gws = [...new Set(s.fixtures.filter((f) => f.finished && f.gw != null && f.gw > last && (f.home === team || f.away === team)).map((f) => f.gw!))].sort((a, b) => a - b); return gws.length > 0 && <p className="two small">{list(gws.map((g) => `GW${g}`))} {gws.length === 1 ? "is" : "are"} not on the map yet.</p>; };
function Map({ d, team }: { d: Detail; team: number }) {
  const { club } = useApp(), { shots, goals } = d.all, known = d.shots.length, hidden = shots - known;
  return <><ShotMap shots={d.shots} title={goalsFrom(goals, shots)} sub={`GW${d.weeks![0]} to GW${d.weeks![1]}. ${hidden > 0 ? `${known} of them ${known === 1 ? "is" : "are"} on the map.` : "Touch a shot to see it."}`} what={(x) => `${END[x.end]} against ${club(x.foe).name}`} when={(x) => `GW${x.gw}, ${x.at}', ${WITH[x.with]} from ${Math.round(x.deep)} m, ${x.xg.toFixed(2)} xG`} />
    {hidden > 0 && <p className="two small">The source does not say where he took the other {hidden === 1 ? "one" : hidden}.</p>}<Late team={team} last={d.weeks![1]} /></>;
}
/** One row for each way of shooting that was used. */
export function Ways({ shots, label }: { shots: Shot[]; label: string }) {
  const row = (name: string, own: Shot[]) => own.length > 0 && <tr key={name}><th scope="row">{name}</th><td>{own.length}</td><td>{own.filter((x) => x.end === "goal").length}</td><td>{own.reduce((a, x) => a + x.xg, 0).toFixed(1)}</td></tr>;
  return <Table fit label={label} head={<><th scope="col"><span className="sr">Way</span></th><th scope="col">Shots</th><th scope="col">Goals</th><th scope="col">xG</th></>}>{(Object.keys(HOW) as How[]).map((h) => row(HOW[h], shots.filter((x) => x.how === h)))}{(["right", "left", "head"] as Body[]).map((b) => row({ right: "Right foot", left: "Left foot", head: "Headers", other: "" }[b], shots.filter((x) => x.with === b)))}</Table>;
}
const RATE: Record<RateKey, [string, number]> = { xg: ["xG", 2], xa: ["xA", 2], shots: ["Shots", 1], box: ["Touches in the box", 1], made: ["Chances created", 1], third: ["Passes into the final third", 1], crosses: ["Good crosses", 1], dc: ["Defensive contributions", 1], cbi: ["Clearances, blocks, interceptions", 1], tackles: ["Tackles", 1], recoveries: ["Recoveries", 1], beaten: ["Dribbled past", 1], xgc: ["xGA, the lower the better", 2], saves: ["Saves", 1], prevented: ["Goals prevented", 2], claims: ["High balls claimed", 1], km: ["", 1], sprints: ["", 1] };
/** Figures with his place under each one: the line is full when he is the best. */
export const Places = ({ of, rows }: { of: number; rows: [label: string, r: Rate | undefined, dp: number][] }) => <ul className="places">{rows.map(([label, r, dp]) => r && <li key={label} style={r.rank == null ? undefined : ({ "--p": Math.max(0.02, (of - r.rank) / Math.max(1, of - 1)) } as CSSProperties)}><span>{label}</span>{r.rank != null && <span className="two">{nth(r.rank)}</span>}<b className="num">{r.v.toFixed(dp).replace("-", "−")}</b></li>)}</ul>;
function Mine({ d, id, keys }: { d: Detail; id: number; keys: RateKey[] }) {
  const { player } = useApp(), ranked = keys.some((k) => d.rates[k]?.rank != null), who = POSITION[player(id).pos].toLowerCase();
  return <><p className="two small">{ranked ? `Against the ${d.of} ${who}s who have played 450 minutes or more. A full line is the best.` : "He needs 450 minutes this season before he can be ranked."}</p><Places of={d.of} rows={keys.map((k) => [RATE[k][0], d.rates[k], RATE[k][1]])} /></>;
}
export const Source = ({ d: { weeks, gaps } }: { d: Pick<Detail, "weeks" | "gaps"> }) => <p className="two small">{weeks ? <>Shots, touches, duels and running come from <a className="ref" href="https://github.com/olbauday/FPL-Core-Insights" target="_blank" rel="noreferrer">FPL-Core-Insights</a>, GW{weeks[0]} to GW{weeks[1]}.{gaps.length > 0 && ` ${list(gaps.map((g) => `GW${g}`))} ${gaps.length === 1 ? "is" : "are"} missing.`} The rest is from FPL.</> : "Shots, touches and duels did not load. These figures are from FPL."}</p>;

export function Attack({ id, d }: { id: number; d: Loaded<Detail> }) {
  const { player, club } = useApp(), p = player(id); if (!d || d === "failed") return <Wait d={d} />;
  const keys: RateKey[] = ["xg", "xa", "shots", "box", "made", ...((p.pos === 4 ? [] : p.pos === 3 ? ["third"] : ["crosses"]) as RateKey[])], km = d.rates.km, sprints = d.rates.sprints;
  return <>{d.shots.length > 0 && d.weeks ? <Map d={d} team={p.team} /> : d.weeks && <><p className="note">{d.all.shots ? `He has taken ${plural(d.all.shots, "shot")}. The source does not say where.` : `No shots in GW${d.weeks[0]} to GW${d.weeks[1]}.`}</p><Late team={p.team} last={d.weeks[1]} /></>}
    <h2>Per 90 minutes</h2><Mine d={d} id={id} keys={keys} />
    {d.shots.length > 0 && <><h2>How he shoots</h2><Ways shots={d.shots} label="How he shoots" /></>}
    {km && sprints && d.top && <><h2>Running</h2><Trio items={[["Top km/h", d.top.toFixed(1)], ["Km per 90", km.v.toFixed(1)], ["Sprints per 90", sprints.v.toFixed(0)]]} /></>}
    {d.shots.length > 0 && <details className="fold"><summary>Every shot</summary><div><Table label="Every shot" head={<><th scope="col">Shot</th>{["Result", "xG", "From", "With"].map((x) => <th scope="col" key={x}>{x}</th>)}</>}>{[...d.shots].reverse().map((x, i) => <tr key={i}><th scope="row"><span className="two">{x.gw}</span> {club(x.foe).short} {x.at}&apos;</th><td>{x.end === "goal" ? <b>Goal</b> : END[x.end]}</td><td>{x.xg.toFixed(2)}</td><td>{Math.round(x.deep)} m</td><td>{WITH[x.with]}</td></tr>)}</Table></div></details>}
    <Source d={d} /></>;
}
/** One column a gameweek, dark when it reaches the number that earns points. */
function Bars({ id, rows, need, get, pays, name }: { id: number; rows: HistRow[]; need: number; get: (r: HistRow) => number; pays: string; name: string }) {
  const { s, player, club } = useApp(), p = player(id), list = rows.filter((r) => r.min > 0).sort((a, b) => a.gw - b.gw), one = list.filter((r) => r.fixtures.length < 2), hit = one.filter((r) => get(r) >= need).length, top = Math.max(need * 1.25, ...list.map(get));
  const foe = (r: HistRow) => r.fixtures.map((x) => { const f = s.fixtures.find((q) => q.id === x); return f ? club(f.home === p.team ? f.away : f.home).name : ""; }).filter(Boolean).join(" and "), what = (r: HistRow) => `${get(r)} against ${foe(r) || "his opponent"}`, when = (r: HistRow) => `GW${r.gw}, ${r.min} minutes, ${get(r) >= need && r.fixtures.length < 2 ? "reached" : r.fixtures.length < 2 ? "not reached" : "two matches"}`;
  const [on, scrub] = useScrub(list.length, `${name} by gameweek`, (x) => Math.min(list.length - 1, Math.max(0, Math.floor(x * list.length))), (i) => `${what(list[i])}, ${when(list[i])}`), now = on == null ? null : list[on];
  if (!list.length) return <p className="note">He has not played this season.</p>;
  return <><Say title={now ? what(now) : hit ? `Reached ${need} in ${hit} of ${plural(one.length, "match", "matches")}` : `Never reached ${need} in ${plural(one.length, "match", "matches")}`} sub={now ? when(now) : pays} />
    <div className={`bars${now ? " on" : ""}`} style={{ "--need": need / top } as CSSProperties} {...scrub}><span className="line"><b>{need}</b></span>{list.map((r, i) => <i key={r.gw} className={`${get(r) >= need ? "hit" : ""}${i === on ? " now" : ""}`} style={{ "--v": get(r) / top } as CSSProperties} />)}</div>
    <p className="ends two num" aria-hidden="true"><span>GW{list[0].gw}</span><span>GW{list.at(-1)!.gw}</span></p>{one.length < list.length && <p className="two small">Gameweeks with two matches are left out of the count.</p>}</>;
}
const share = ([won, all]: [number, number]) => `${Math.round((100 * won) / all)}%, ${won} of ${all}`;
export function Defence({ id, d, rows, wait }: { id: number; d: Loaded<Detail>; rows: HistRow[] | null; wait: ReactNode }) {
  const { s, player } = useApp(), p = player(id), sc = s.rules.scoring, keeper = p.pos === 1, clean = p.pos <= 2 && p.cs != null, x = d && d !== "failed" ? d : null;
  const keys: RateKey[] = keeper ? ["saves", "prevented", "claims", "xgc"] : ["dc", "cbi", "tackles", ...((p.pos > 2 ? ["recoveries"] : []) as RateKey[]), "beaten", ...((p.pos === 2 ? ["xgc"] : []) as RateKey[])];
  return <>{!rows ? wait : keeper ? <Bars id={id} rows={rows} need={sc.savesPer} get={(r) => r.saves} name="Saves" pays={`Saves. Every ${sc.savesPer} earn 1 point.`} /> : <Bars id={id} rows={rows} need={sc.dcNeed[p.pos]} get={(r) => r.dc} name="Defensive contributions" pays={`Defensive contributions. ${sc.dcNeed[p.pos]} earn ${sc.dc[p.pos]} points.`} />}
    <h2>Per 90 minutes</h2>{x ? <Mine d={x} id={id} keys={keys} /> : <Wait d={d} />}
    {(x?.duels || x?.air || clean) && <dl className="pairs">{clean && <div><dt>Clean sheets</dt><dd>{p.cs}</dd></div>}{!keeper && x?.duels && <div><dt>Duels won</dt><dd>{share(x.duels)}</dd></div>}{!keeper && x?.air && <div><dt>Won in the air</dt><dd>{share(x.air)}</dd></div>}</dl>}
    {x && <Source d={x} />}</>;
}
