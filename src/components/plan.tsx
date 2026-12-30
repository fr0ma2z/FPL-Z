"use client";
import { useState, type CSSProperties } from "react";
import { analyse, type Rated } from "@/lib/analysis";
import { CHIP_LABEL } from "@/lib/types";
import { ahead, Bones, Door, Fx, HORIZONS, list, money, plural, Row, Run, Seg, Shirt, signed, Squad, Swap } from "./bits";
import { NextMove } from "./home";
import { nav } from "./nav";
import { Act, Screen, Sheet, Title } from "./shell";
import { useApp } from "./state";
import { useAnswer, useWork } from "./work";

/** The first gameweek always repeats the answer the suggestions give, so the two never disagree. */
function usePlan() { const { m, weeks } = useApp(), a = useAnswer(), r = a.state === "ready" ? a.r : null; return { a, r, plan: useWork("plan", r ? { m, weeks, first: r.first } : null) }; }
export function Plan() {
  const { s, m, player, weeks, setWeeks } = useApp(), { a, r, plan } = usePlan(), p = plan?.data, name = (i: number) => player(i).name, gain = p ? p.best.net - p.hold.net : 0, made = (m.recent ?? []).filter((x) => m.set?.gw === x.gw);
  const later = s.chips.filter((c) => s.nextGw != null && c.start > s.nextGw).map((c) => c.start);
  return <Screen title="Plan" act={m.squad.length ? <NextMove /> : <Act mid onClick={() => nav({ view: "today" })}>Load your team</Act>} tools={<Seg label="Gameweeks to plan" value={weeks} options={HORIZONS} onChange={setWeeks} />} hero={<div className="tell"><b className="huge num">{p ? (Math.round(gain) ? signed(gain, 0) : "0") : "–"}</b><span>points over<br /><span className="two">{ahead(weeks)}</span></span></div>}>
    {!m.squad.length ? <p className="two" style={{ paddingTop: 16 }}>Load your team to see its transfers week by week.</p> : a.state === "blocked" ? <p className="two" style={{ paddingTop: 16 }}>{a.why[0]}</p> : plan?.error ? <p className="note" style={{ marginTop: 14 }}>{plan.error}</p> : !p || !r ? <Bones n={weeks} label="Building your plan" /> : <ul>{p.best.weeks.map((w, k) => <li key={w.gw}><button type="button" className="li tall" onClick={() => nav({ sheet: `week-${w.gw}` })}><b className={k ? "two" : "blue"} style={{ width: 58, flex: "none" }}>GW{w.gw}</b><span className={k ? "grow" : "grow blue"}>{w.moves.length ? w.moves.map((x) => <Swap key={x.in} out={name(x.out)} into={name(x.in)} />) : !k && made.length ? <><Swap out={name(made[0].out)} into={name(made[0].in)} /><span className="two">Done</span></> : <b>No transfer</b>}{w.hit > 0 && <span className="two">costs {w.hit} points</span>}</span></button></li>)}</ul>}
    {p && <p className="two small" style={{ paddingTop: 10 }}>{Math.round(gain) ? "Against making no transfers. " : ""}Only the first gameweek is worth acting on. The rest changes after every match.</p>}
    {p && <><h2>Chips</h2>{p.chips.length ? p.chips.filter((c, i) => p.chips.findIndex((x) => x.chip === c.chip) === i).map((c) => <details className="fold" key={c.chip}><summary>{CHIP_LABEL[c.chip]}</summary><div><p className="two">Best in Gameweek {c.gw}: {signed(c.gain)} points. {c.detail}. Use it by Gameweek {c.window.stop}.</p>{c.ids && <ul>{c.ids.filter((i) => !m.squad.some((o) => o.id === i)).map((i) => <li key={i}><Row id={i} sub={`${money(player(i).cost)}, comes in`} /></li>)}</ul>}</div></details>) : <p className="two small">{later.length && !m.chips.length ? `You have used this half's chips. The next set opens in Gameweek ${Math.min(...later)}.` : "No chips to plan. Tick the ones you still have in Team settings."}</p>}</>}
    <h2>Look ahead</h2><Door title="Fixtures" sub="Your players and every club" onClick={() => nav({ over: "fixtures" })} /><Door last title="Club table" sub="Results, xG and xGA" onClick={() => nav({ over: "clubs" })} /></Screen>;
}
/** One gameweek of the plan: who to swap, and the team it leaves. */
export function WeekSheet({ gw }: { gw: number }) {
  const { player, xp, s } = useApp(), { plan } = usePlan(), k = plan?.data?.best.weeks.findIndex((w) => w.gw === gw) ?? -1, w = plan?.data?.best.weeks[k], name = (i: number) => player(i).name; if (!w) return <Sheet cap={<Title>Gameweek {gw}</Title>}><p>{plan ? "This gameweek is not in the plan." : "Working it out."}</p></Sheet>;
  const gws = s.forecast.gws.filter((g) => g >= gw);
  return <Sheet tall act={k ? undefined : <NextMove />} cap={<>{w.moves.length > 0 && <div className="who">{w.moves.map((x) => <Shirt key={x.in} id={x.in} />)}</div>}<Title>{w.moves.length ? `Sell ${list(w.moves.map((x) => name(x.out)))}, buy ${list(w.moves.map((x) => name(x.in)))}` : "No transfer"}</Title><p className="two">Gameweek {gw}</p></>}>
    {w.moves.length > 0 && <div>{w.moves.flatMap((x) => [x.in, x.out]).map((i) => <Run key={i} id={i} gws={gws} />)}</div>}
    <dl className="pairs"><div><dt>Captain</dt><dd>{name(w.lineup.captain)}</dd></div><div><dt>Points expected</dt><dd>{w.points.toFixed(0)}</dd></div><div><dt>Free transfers left</dt><dd>{w.freeAfter} next week</dd></div><div><dt>Bank</dt><dd>{money(w.bank)}</dd></div></dl>
    <h2>The eleven</h2><div style={{ marginTop: -8 }}><Squad l={w.lineup} fresh={w.moves.map((x) => x.in)} end={(id) => <><Fx team={player(id).team} gw={gw} /><b className="num" style={{ width: 34, textAlign: "right" }}>{xp(id, gw).toFixed(1)}</b></>} /></div></Sheet>;
}
/** Fixtures the way FPL colours them, for the squad or for all twenty clubs. */
export function Fixtures() {
  const { s, m, player, weeks, setWeeks } = useApp(), [who, setWho] = useState<"mine" | "all">(m.squad.length ? "mine" : "all"), gws = s.forecast.gws.slice(0, weeks);
  const run = s.clubs.map((c) => { const d = s.fixtures.flatMap((x) => (x.gw == null || !gws.includes(x.gw) ? [] : x.home === c.id ? [x.fdrHome ?? 3] : x.away === c.id ? [x.fdrAway ?? 3] : [])); return { c, games: d.length, avg: d.length ? d.reduce((a, b) => a + b, 0) / d.length : 9 }; }).sort((a, b) => a.avg - b.avg || b.games - a.games || a.c.name.localeCompare(b.c.name));
  const own = m.squad.map((o) => player(o.id)).sort((a, b) => a.pos - b.pos || a.name.localeCompare(b.name));
  return <Sheet tall cap={<><Title>Fixtures</Title><p className="two">{ahead(gws.length)[0].toUpperCase() + ahead(gws.length).slice(1)}</p></>}>
    <Seg label="Whose fixtures" value={who} options={[["mine", "My players"], ["all", "All clubs"]]} onChange={setWho} /><Seg label="Gameweeks" value={weeks} options={HORIZONS.map(([n]) => [n, `Next ${n}`])} onChange={setWeeks} />
    <div className="grid" role="table" aria-label={who === "mine" ? "Fixtures for your squad" : "Fixtures for every club"} style={{ "--n": gws.length } as CSSProperties}><div role="row" className="head"><span role="columnheader" style={{ textAlign: "left" }}>{who === "mine" ? "Player" : "Easiest first"}</span>{gws.map((g) => <span role="columnheader" key={g}>GW{g}</span>)}</div>
      {who === "mine" ? own.map((p) => <div role="row" key={p.id}><span role="rowheader"><button type="button" onClick={() => nav({ player: p.id })}>{p.name}</button></span>{gws.map((g) => <span role="cell" key={g}><Fx team={p.team} gw={g} /></span>)}</div>) : run.map(({ c }) => <div role="row" key={c.id}><span role="rowheader">{c.name}</span>{gws.map((g) => <span role="cell" key={g}><Fx team={c.id} gw={g} /></span>)}</div>)}</div>
    {who === "mine" && !own.length && <p className="two">Load your team to see its fixtures.</p>}<p className="two small">Colours are FPL&apos;s own ratings: <span className="fx f2">easy</span> <span className="fx f3">medium</span> <span className="fx f4">hard</span></p></Sheet>;
}
/** Strongest players and weak spots in the squad the person owns. */
export function Analysis() {
  const { s, m, club } = useApp(), a = m.squad.length ? analyse(s, m) : null, n = s.forecast.gws.length;
  const people = (l: Rated[], none: string) => (l.length ? <ul>{l.map((x) => <li key={x.id}><Row id={x.id} className="tall" sub={x.why}><b className="num">{x.xp.toFixed(0)}</b></Row></li>)}</ul> : <p className="two">{none}</p>);
  return <Sheet tall act={a ? <NextMove /> : undefined} cap={<><Title>Team analysis</Title><p className="two">Points expected over {ahead(n)}</p></>}>
    {!a ? <p>Load your team first.</p> : <><h2>Strongest</h2>{people(a.strong, "Nobody ranks in the top 15% for his position.")}<h2>Weak spots</h2>{people(a.weak, "None. Nobody is flagged, unlikely to start or in the bottom half.")}
      <p className="two small">Ranks compare players likely to start in the same position.{a.full.length > 0 && ` You have ${plural(s.rules.clubLimit, "player")} from ${list(a.full.map((r) => club(r.club).name))}, which is the limit.`}</p></>}</Sheet>;
}
