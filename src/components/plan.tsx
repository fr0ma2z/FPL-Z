"use client";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { answer } from "@/lib/answer";
import { remind } from "@/lib/calendar";
import { chipOptions, multiPlan, type ChipView, type MultiPlan } from "@/lib/decision";
import { CHIP_LABEL, Door, Fx, Legend, money, Name, plural, Seg, signed } from "./bits";
import { useApp } from "./state";
import { Ahead } from "./today";

interface Result { key: string; hold: MultiPlan; best: MultiPlan; chips: ChipView[]; wait: string | null; error?: string }
export function Plan() {
  const { s, m, now, go, player, time } = useApp(), [h, setH] = useState(5), [res, setRes] = useState<Result | null>(null), [show, setShow] = useState<"plan" | "fixtures">("plan"), minute = Math.floor(now / 60_000) * 60_000;
  const gws = useMemo(() => s.forecast.gws.slice(0, h), [s, h]), key = JSON.stringify([m, h, s.asOf]), name = (i: number) => player(i)?.name ?? `#${i}`;
  useEffect(() => { if (res?.key === key || !m.squad.length) return; const t = setTimeout(() => { try { const a = answer(s, m, minute); if ("blocked" in a) throw new Error(a.blocked[0]); setRes({ key, wait: a.advice.decision.wait_for, ...multiPlan(s, m, gws, { first: a.first }), chips: chipOptions(s, m, gws) }); } catch (e) { setRes({ key, error: e instanceof Error ? e.message : "Planning failed.", chips: [], wait: null } as unknown as Result); } }, 40); return () => clearTimeout(t); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- the key holds every input
  const r = res?.key === key ? res : null;
  return <><div className="head"><div><h1>Plan</h1></div></div>
    <Seg label="Show" value={show} options={[["plan", "My transfers"], ["fixtures", "Fixtures"]]} onChange={setShow} />
    {show === "fixtures" ? <><ClubRuns />{m.squad.length > 0 && <Ahead />}<Door to="clubs" title="Club table" sub="Results, xG and xGA, season so far" /></> : !m.squad.length ? <section className="panel"><p>Load your team to plan its transfers.</p><div><button type="button" className="primary" onClick={() => go("today")}>Load my team</button></div></section> : <>
      <Seg label="Gameweeks to plan" value={h} options={[[1, "Next 1"], [3, "Next 3"], [5, "Next 5"]]} onChange={setH} />
      {!r ? <div className="skeleton" role="status"><span className="sr">Building your plan</span></div> : r.error ? <p className="note err">{r.error}</p> : <>
        <p className="lead">{r.best.weeks.some((w) => w.moves.length) ? <><b className="num">{signed(r.best.net - r.hold.net)} points</b> over {plural(h, "gameweek")}, against making no transfers.</> : "Make no transfers. Nothing found beats your team."}</p>
        <ol className="weeks">{r.best.weeks.map((w, k) => <li className="week" key={w.gw}><div className="week-gw"><b>GW{w.gw}</b>{!k && <span className="muted small">Next</span>}</div><div className="week-do">{w.moves.length ? w.moves.map((x) => <div key={x.in} className="mini"><span>{name(x.out)}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-label="to" role="img"><path d="M5 12h13m-5-5 5 5-5 5" /></svg><b>{name(x.in)}</b></div>) : <b>Save the transfer</b>}{!k && w.moves.length > 0 && r.wait && <span className="small">Wait until {r.wait}.</span>}<span className="muted small">Captain {name(w.lineup.captain)}. {plural(w.freeAfter, "free transfer")} next, {money(w.bank)} in the bank{w.hit ? `, costs ${w.hit} points` : ""}.</span></div></li>)}</ol>
        <p className="muted small">Later weeks will change with injuries and form. Only act on the first one.</p>
        <section className="block"><h2>Chips</h2>{r.chips.length ? <ul className="list">{r.chips.map((c) => <li key={c.chip + c.gw}><div className="row between"><b>{CHIP_LABEL[c.chip]} in GW{c.gw}</b><b className="num">{signed(c.gain)}</b></div><p className="muted small">{c.detail}. Use by GW{c.window.stop}.</p>{c.ids && (c.chip === "wildcard" || c === r.chips.find((x) => x.chip === "freehit")) && <details className="more"><summary>See the squad</summary><div className="row">{c.ids.map((i) => <Name key={i} id={i} />)}</div></details>}</li>)}</ul> : <p>{(() => { const n = s.chips.filter((c) => s.nextGw != null && c.start > s.nextGw).map((c) => c.start); return n.length && !m.chips.length ? `You have used this half's chips. The next set opens in Gameweek ${Math.min(...n)}.` : "No chips to plan. Tick the ones you still have in Team settings."; })()}</p>}</section></>}</>}
    {s.deadline && <div className="row between"><span className="muted small">Deadline {time(s.deadline)}</span><button type="button" onClick={() => remind(s)}>Add to calendar</button></div>}</>;
}
/** Every club's next matches, easiest run first. */
function ClubRuns() {
  const { s } = useApp(), gws = s.forecast.gws, [n, setN] = useState(5), use = gws.slice(0, n);
  const rows = s.clubs.map((c) => { const f = s.fixtures.filter((x) => x.gw != null && use.includes(x.gw) && (x.home === c.id || x.away === c.id)), d = f.map((x) => (x.home === c.id ? x.fdrHome : x.fdrAway) ?? 3); return { c, games: f.length, avg: d.length ? d.reduce((a, b) => a + b, 0) / d.length : 9 }; }).sort((a, b) => a.avg - b.avg || b.games - a.games || a.c.name.localeCompare(b.c.name));
  return <section className="ahead"><div className="row between"><h2>Easiest runs</h2></div><Seg label="Gameweeks compared" value={n} options={[[1, "Next 1"], [3, "Next 3"], [5, "Next 5"]]} onChange={setN} /><Legend />
    <div className="grid" role="table" aria-label="Fixtures for every club" style={{ "--cols": n } as CSSProperties}><div role="row" className="grid-row grid-head"><span role="columnheader">Club</span>{use.map((g) => <span role="columnheader" key={g}>GW{g}</span>)}</div>{rows.map(({ c }) => <div role="row" className="grid-row" key={c.id}><span role="rowheader" className="grid-name"><b>{c.name}</b></span>{use.map((g) => <span role="cell" key={g}><Fx team={c.id} gw={g} /></span>)}</div>)}</div></section>;
}
