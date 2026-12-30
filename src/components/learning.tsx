"use client";
import { useEffect, useState, type PointerEvent as Point } from "react";
import bt from "@/lib/backtest.json" with { type: "json" };
import { review } from "@/lib/review";
import { saveFile } from "@/lib/save";
import type { Week } from "@/lib/replay";
import { int, plural, pt, Row, signed, Table } from "./bits";
import { Icon, Sheet, Title } from "./shell";
import { useApp } from "./state";

interface Learnt { newest: number | null; next: number | null; weeks: Week[]; moved: Record<string, [number, number]> }
const mean = (w: Week[], k: "miss" | "form" | "stopped") => w.reduce((a, x) => a + x[k] * x.players, 0) / Math.max(1, w.reduce((a, x) => a + x.players, 0));
/** What the forecast has learned from, how close it comes, and what the newest matches changed. All of it is worked out again after every match. */
export function Learning() {
  const { s, m, mode, club, time, now } = useApp(), L = s.learned, [d, setD] = useState<Learnt | null>(null), [err, setErr] = useState(false), at = s.sources.map((x) => x.retrievedAt).filter((x) => x != null).sort().at(-1) ?? null;
  useEffect(() => { let on = true; fetch(`/api/learning?mode=${mode}`).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((x) => { if (on) setD(x); }, () => { if (on) setErr(true); }); return () => { on = false; }; }, [mode, s.asOf]);
  const coming = s.fixtures.filter((f) => !f.finished && f.kickoff).sort((a, b) => a.kickoff!.localeCompare(b.kickoff!))[0], live = coming && Date.parse(coming.kickoff!) < now, late = d?.weeks.slice(-6) ?? [];
  const own = new Set(m.squad.map((o) => o.id)), all = Object.entries(d?.moved ?? {}).map(([id, [a, b]]) => ({ id: Number(id), a, b })).filter((x) => Math.abs(x.b - x.a) >= 0.1).sort((x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a)), mine = all.filter((x) => own.has(x.id)), shown = (mine.length ? mine : all).slice(0, 5);
  return <Sheet tall cap={<><Title>What it has learned</Title><div className="tell" style={{ marginTop: 10 }}><b className="huge num three" style={{ fontSize: "clamp(3rem, 9.5cqh, 5rem)" }}>{L.matches}</b><span>matches this season<br /><span className="two">{mode === "demo" ? "all of them invented" : `${plural(L.gws, "gameweek")}${L.now ? ` and ${L.now.done} of ${L.now.of} in Gameweek ${L.now.gw}` : ""}`}</span></span></div></>}>
    <dl className="pairs"><div><dt>Performances by players</dt><dd>{int(L.games)}</dd></div>{L.seasons.length > 0 && <div><dt>Seasons before this one</dt><dd>{L.seasons.join(" and ")}, {int(L.before)} more</dd></div>}<div><dt>Last looked at FPL</dt><dd>{time(at, "short")}</dd></div>{coming && <div><dt>Learns again</dt><dd>{live ? "when" : "after"} {club(coming.home).name} v {club(coming.away).name}{live ? " ends" : `, ${time(coming.kickoff, "day")}`}</dd></div>}</dl>
    <p className="two small">It learns by itself. After each match it works out every player and club again, then checks its own past forecasts.</p>
    <h2>How close it comes</h2>{err ? <p className="note">The check did not load. Try again in a minute.</p> : !d ? <p className="two" role="status">Checking its past forecasts.</p> : d.weeks.length < 3 ? <p className="two">It needs a few more gameweeks to check itself.</p> : <>
      <p>It misses by <b className="num">{mean(d.weeks, "miss").toFixed(2)}</b> points a player on average. A player&apos;s recent average misses by <span className="num">{mean(d.weeks, "form").toFixed(2)}</span>.</p><Chart weeks={d.weeks} />
      <p className="two small">Each forecast was made again with only the matches before that gameweek. {d.weeks.length > 8 && `Had it stopped learning after Gameweek 3, it would miss by ${mean(late, "stopped").toFixed(2)} in the last ${late.length} gameweeks, not ${mean(late, "miss").toFixed(2)}.`}</p></>}
    {shown.length > 0 && d && <><h2>{mine.length ? "Your players after" : "What changed after"} the Gameweek {d.newest} matches</h2><ul>{shown.map((x) => <li key={x.id}><Row id={x.id}><span className="two num">{pt(x.a)}</span><Icon name="arrow" label="to" /><b className="num">{pt(x.b)}</b></Row></li>)}</ul><p className="two small">Points expected in Gameweek {d.next}, before and after their newest match.</p></>}
    <Decisions />
    <details className="fold"><summary>The full test</summary><div><p className="two small">Before the season the model was fitted on {bt.trainedOn} only. Then it forecast gameweeks it had never seen, using what was known before each deadline. Lower is better.</p>
      {bt.seasons.map((x) => <div key={x.season} style={{ display: "grid", gap: 14 }}><Table fit label={`Forecast error ${x.season}`} head={<><th scope="col">{x.season}, GW{x.gws[0]} to {x.gws[1]}</th><th scope="col">Typical error</th><th scope="col">Average miss</th></>}>{x.accuracy.map((a) => <tr key={a.id}><th scope="row">{a.label}</th><td>{a.rmse.toFixed(2)}</td><td>{a.mae.toFixed(2)}</td></tr>)}</Table><Table fit label={`Transfers ${x.season}`} head={<><th scope="col">One transfer a week by</th><th scope="col">Points a week</th></>}>{x.managers.map((a) => <tr key={a.id}><th scope="row">{a.label}</th><td>{a.perGw.toFixed(1)}</td></tr>)}</Table></div>)}
      <p className="two small">Buying the most-bought player each week did about as well as the model, so it does not claim to beat the crowd. {bt.seasons[0].squads} random squads shared one season, so small gaps are chance.</p></div></details></Sheet>;
}
/** Average miss by gameweek. Dark is FPL Z, light is a player's recent average. */
function Chart({ weeks }: { weeks: Week[] }) {
  const [on, setOn] = useState<number | null>(null), W = 340, H = 150, L = 26, R = 8, T = 10, B = 22, all = weeks.flatMap((w) => [w.miss, w.form]), lo = Math.floor(Math.min(...all) * 5) / 5, hi = Math.ceil(Math.max(...all) * 5) / 5;
  const x = (i: number) => L + (i / (weeks.length - 1)) * (W - L - R), y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B), line = (k: "miss" | "form") => weeks.map((w, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(w[k]).toFixed(1)}`).join(""), ticks = [lo, (lo + hi) / 2, hi], w = weeks[on ?? weeks.length - 1], i = on ?? weeks.length - 1;
  const move = (e: Point<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(), u = ((e.clientX - b.left) / b.width) * W; setOn(Math.max(0, Math.min(weeks.length - 1, Math.round(((u - L) / (W - L - R)) * (weeks.length - 1))))); };
  return <figure><figcaption className="legend"><span className="two">Gameweek {w.gw}</span><span><i />FPL Z <b className="num">{w.miss.toFixed(2)}</b></span><span className="pale"><i />Recent average <b className="num">{w.form.toFixed(2)}</b></span></figcaption>
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Average miss from Gameweek ${weeks[0].gw} to ${weeks.at(-1)!.gw}. FPL Z was closer in ${weeks.filter((q) => q.miss < q.form).length} of ${weeks.length}.`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setOn(null)}>
      {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="rule" /><text x={L - 6} y={y(v) + 3.5} textAnchor="end">{v.toFixed(1)}</text></g>)}{weeks.map((q, j) => ((weeks.length - 1 - j) % 3 === 0 ? <text key={q.gw} x={x(j)} y={H - 5} textAnchor="middle">{q.gw}</text> : null))}
      <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} className="cross" /><path d={line("form")} className="pale" /><path d={line("miss")} /><circle cx={x(i)} cy={y(w.form)} r="4.5" className="pale" /><circle cx={x(i)} cy={y(w.miss)} r="4.5" /></svg>
    <details className="fold"><summary>The same in numbers</summary><div><Table fit label="Average miss by gameweek" head={<><th scope="col">Gameweek</th><th scope="col">FPL Z</th><th scope="col">Recent average</th></>}>{weeks.map((q) => <tr key={q.gw}><th scope="row">{q.gw}</th><td>{q.miss.toFixed(2)}</td><td>{q.form.toFixed(2)}</td></tr>)}</Table></div></details></figure>;
}
type Res = { finished: boolean; final: boolean; points: Record<string, { pts: number; min: number }> };
/** What the person did with the advice, scored with official points against leaving the team alone. */
function Decisions() {
  const { log, s, mode } = useApp(), [res, setRes] = useState<Record<number, Res>>({}), done = [...new Set(log.map((e) => e.gw))].filter((g) => s.fixtures.some((f) => f.gw === g) && s.fixtures.filter((f) => f.gw === g).every((f) => f.finished)).join();
  useEffect(() => { let on = true; for (const g of done ? done.split(",") : []) fetch(`/api/results/${g}?mode=${mode}`).then((r) => (r.ok ? r.json() : null)).then((x) => { if (on && x) setRes((o) => ({ ...o, [g]: x })); }, () => {}); return () => { on = false; }; }, [done, mode]);
  const rows = log.map((e) => ({ e, r: res[e.gw] ? review(e, res[e.gw].points, s.rules) : null })), ok = rows.filter((x) => x.r), sum = ok.reduce((a, x) => a + x.r!.diff, 0), playing = (g: number) => s.fixtures.some((f) => f.gw === g && f.started);
  return <><h2>Your decisions</h2>{!log.length ? <p className="two small">When you tell FPL Z that you made its changes, they appear here. After the gameweek they are scored against leaving your team alone.</p> : <>{ok.length > 0 && <p><b className="num">{signed(sum, 0)} points</b> from {plural(ok.length, "gameweek")}, against leaving your team alone.{ok.length < 20 ? " That is too few to judge." : ""}</p>}
    <ul>{[...rows].reverse().map(({ e, r }) => <li key={e.id}><div className="li tall"><span className="grow"><b>{e.headline}</b><span className="two">Gameweek {e.gw}{e.forecastNet == null ? "" : `, ${signed(e.forecastNet)} expected`}</span></span><b className="num">{r ? signed(r.diff, 0) : <span className="two small">{playing(e.gw) ? "Being played" : "Not played"}</span>}</b></div></li>)}</ul><button type="button" className="quiet" onClick={() => void saveFile("fpl-z-decisions.json", "application/json", JSON.stringify(log, null, 2))}>Download my decisions</button></>}</>;
}
