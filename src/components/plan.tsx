"use client";
import { useState, type CSSProperties } from "react";
import { analyse, type Rated } from "@/lib/analysis";
import { CHIP_LABEL } from "@/lib/types";
import { ems } from "@/lib/fit";
import { settle } from "@/lib/formation";
import { nextDouble } from "@/lib/normalize";
import { ahead, Bones, Fx, HORIZONS, list, money, plural, Row, Run, Seg, Shirt, signed, Squad } from "./bits";
import { useGo } from "./home";
import { nav } from "./nav";
import { Name, useMen, type Scene } from "./pitch";
import { Sheet, Title } from "./shell";
import { useApp } from "./state";
import { NOBODY } from "./welcome";
import { useAnswer, useWork } from "./work";

/** The first gameweek always repeats the answer the steps give, so the two never disagree. */
function usePlan(on = true) { const { m, weeks } = useApp(), a = useAnswer(), r = a.state === "ready" ? a.r : null; return { a, r, plan: useWork("plan", on && r ? { m, weeks, first: r.first } : null) }; }
/** The plan: the same pitch, one gameweek at a time. The dock holds the gameweeks instead of the substitutes. */
export function usePlanScene(on: boolean): Scene {
  const { m, player, weeks, setWeeks } = useApp(), men = useMen(), go = useGo(), { a, r, plan } = usePlan(on), [gw, setGw] = useState<number | null>(null), p = plan?.data, name = (i: number) => player(i).name;
  const bar = { tab: "planner", tabs: true, go }, tools = <Seg label="Gameweeks to plan" value={weeks} options={HORIZONS} onChange={setWeeks} />, now = m.picked?.lineup, ws = p?.best.weeks ?? [], k = Math.max(0, ws.findIndex((w) => w.gw === gw)), w = ws[k];
  if (!w || !r) return { id: `plan ${a.state} ${!!plan?.error}`, title: "Plan", sub: !m.squad.length ? "Load your team to see its transfers week by week" : a.state === "blocked" ? a.why[0] : plan?.error ?? `Working out ${ahead(weeks)}`, tools: m.squad.length ? tools : undefined, bar, wait: a.state !== "blocked" && !plan?.error, men: now ? men(now.xi, now.bench, () => ({})) : NOBODY };
  // Each gameweek keeps the order of the one before it, so only the players who change have to walk.
  const pos = (i: number) => player(i).pos, order = ws.slice(0, k + 1).reduce((xi, x) => settle(xi, x.lineup.xi, pos), r.was?.xi ?? r.lineup.xi), done = k ? undefined : (m.recent ?? []).find((x) => x.gw === w.gw), fresh = new Set([...w.moves.map((x) => x.in), ...(done ? [done.in] : [])]);
  return { id: `plan ${weeks} ${w.gw}`, title: `Gameweek ${w.gw}`, open: () => nav({ sheet: `week-${w.gw}` }), tools, bar, swipe: (by) => { const x = ws[k + by]; if (x) setGw(x.gw); },
    sub: w.moves.length ? `Buy ${list(w.moves.map((x) => name(x.in)))}, sell ${list(w.moves.map((x) => name(x.out)))}${w.hit ? ` for ${w.hit} points` : ""}` : done ? `${name(done.out)} to ${name(done.in)} is done` : "No transfer needed",
    men: men(order, w.lineup.bench, (id, up) => ({ mood: up ? undefined : "off", mark: fresh.has(id) ? "in" : undefined, arm: id === w.lineup.captain ? "C" : undefined, under: <Fx team={player(id).team} gw={w.gw} /> }), [...new Set([...m.squad.map((o) => o.id), ...ws.flatMap((x) => [...x.lineup.xi, ...x.lineup.bench])])]),
    board: <div className="strip" role="group" aria-label="Gameweeks" style={{ "--n": ws.length, "--i": k } as CSSProperties}>{ws.map((x, i) => { const first = x.moves[0], old = !i && !first ? (m.recent ?? []).find((q) => q.gw === x.gw) : undefined, who = first?.in ?? old?.in; return <button type="button" key={x.gw} aria-pressed={i === k} onClick={() => setGw(x.gw)}><span>GW{x.gw}</span>{who ? <Shirt id={who} /> : <i aria-hidden="true" />}<Name text={who ? name(who) : "None"} />{x.moves.length > 1 && <span className="sr">and {x.moves.length - 1} more</span>}</button>; })}</div> };
}
/** One gameweek of the plan: who to swap, and the team it leaves. */
export function WeekSheet({ gw }: { gw: number }) {
  const { player, xp, s, weeks } = useApp(), { plan } = usePlan(), p = plan?.data, w = p?.best.weeks.find((x) => x.gw === gw), name = (i: number) => player(i).name; if (!p || !w) return <Sheet cap={<Title>Gameweek {gw}</Title>}><p>{plan ? "This gameweek is not in the plan." : "Working it out."}</p></Sheet>;
  const gws = s.forecast.gws.filter((g) => g >= gw), gain = p.best.net - p.hold.net;
  return <Sheet tall cap={<><Title>{w.moves.length ? `Sell ${list(w.moves.map((x) => name(x.out)))}, buy ${list(w.moves.map((x) => name(x.in)))}` : "No transfer"}</Title><p className="two">Gameweek {gw}</p></>}>
    {w.moves.length > 0 && <div>{w.moves.flatMap((x) => [x.in, x.out]).map((i) => <Run key={i} id={i} gws={gws} />)}</div>}
    <dl className="pairs"><div><dt>Captain</dt><dd>{name(w.lineup.captain)}</dd></div><div><dt>Points expected</dt><dd>{w.points.toFixed(0)}</dd></div><div><dt>Free transfers left</dt><dd>{w.freeAfter} next week</dd></div><div><dt>Bank</dt><dd>{money(w.bank)}</dd></div></dl>
    <p className="two small">{Math.round(gain) ? `The whole plan adds ${signed(gain, 0)} points over ${ahead(weeks)}, against making no transfers. ` : ""}Only the first gameweek is worth acting on. The rest changes after every match.</p>
    <h2>The eleven</h2><div style={{ marginTop: -8 }}><Squad l={w.lineup} fresh={w.moves.map((x) => x.in)} end={(id) => <><Fx team={player(id).team} gw={gw} /><b className="num" style={{ width: 34, textAlign: "right" }}>{xp(id, gw).toFixed(1)}</b></>} /></div></Sheet>;
}
/** When each chip is worth most. */
export function Chips() {
  const { s, m, player } = useApp(), { a, plan } = usePlan(), p = plan?.data, opens = Math.min(...s.chips.filter((c) => s.nextGw != null && c.start > s.nextGw).map((c) => c.start)), fresh = !m.chips.length && opens < Infinity, twice = nextDouble(s), mine = p?.chips.filter((c, i) => p.chips.findIndex((x) => x.chip === c.chip) === i) ?? [];
  return <Sheet tall cap={<><Title>Chips</Title><p className="two">{fresh ? `The next set opens in Gameweek ${opens}` : "The best gameweek for each one"}</p></>}>{!m.squad.length ? <p>Load your team first.</p> : a.state === "blocked" ? <p>{a.why[0]}</p> : !p ? <Bones n={4} label="Trying every chip" /> : mine.length ? <div>{mine.map((c) => <details className="fold" key={c.chip} open={mine.length < 3}><summary><span className="grow">{CHIP_LABEL[c.chip]}</span><span className="two num">GW{c.gw}, {signed(c.gain)} points</span></summary><div><p className="two">{c.detail}. Use it by Gameweek {c.window.stop}.</p>{c.ids && <ul>{c.ids.filter((i) => !m.squad.some((o) => o.id === i)).map((i) => <li key={i}><Row id={i} sub={`${money(player(i).cost)}, comes in`} /></li>)}</ul>}</div></details>)}<p className="two small" style={{ marginTop: 16 }}>{twice ? `Some clubs play twice in Gameweek ${twice}. Chips are usually worth more then.` : "No club plays twice in one gameweek yet. Chips are usually worth more when that happens, so you can wait."}</p></div>
    : <p className="two">{fresh ? "You have used this half's chips." : "No chips to plan. Tick the ones you still have in Team settings."}</p>}</Sheet>;
}
const wide = (text: string) => ({ "--len": ems(text) }) as CSSProperties;
/** Fixtures the way FPL colours them, for the squad or for all twenty clubs. */
export function Fixtures() {
  const { s, m, player, weeks, setWeeks } = useApp(), [who, setWho] = useState<"mine" | "all">(m.squad.length ? "mine" : "all"), gws = s.forecast.gws.slice(0, weeks);
  const run = s.clubs.map((c) => { const d = s.fixtures.flatMap((x) => (x.gw == null || !gws.includes(x.gw) ? [] : x.home === c.id ? [x.fdrHome ?? 3] : x.away === c.id ? [x.fdrAway ?? 3] : [])); return { c, games: d.length, avg: d.length ? d.reduce((a, b) => a + b, 0) / d.length : 9 }; }).sort((a, b) => a.avg - b.avg || b.games - a.games || a.c.name.localeCompare(b.c.name));
  const own = m.squad.map((o) => player(o.id)).sort((a, b) => a.pos - b.pos || a.name.localeCompare(b.name));
  return <Sheet tall cap={<><Title>Fixtures</Title><p className="two">{ahead(gws.length)[0].toUpperCase() + ahead(gws.length).slice(1)}</p></>}>
    <Seg label="Whose fixtures" value={who} options={[["mine", "My players"], ["all", "All clubs"]]} onChange={setWho} /><Seg label="Gameweeks" value={weeks} options={HORIZONS.map(([n]) => [n, `Next ${n}`])} onChange={setWeeks} />
    <div className="grid" role="table" aria-label={who === "mine" ? "Fixtures for your squad" : "Fixtures for every club"} style={{ "--n": gws.length } as CSSProperties}><div role="row" className="head"><span role="columnheader" style={{ textAlign: "left" }}>{who === "mine" ? "Player" : "Easiest first"}</span>{gws.map((g) => <span role="columnheader" key={g}>GW{g}</span>)}</div>
      {who === "mine" ? own.map((p) => <div role="row" key={p.id}><span role="rowheader" style={wide(p.name)}><button type="button" onClick={() => nav({ player: p.id })}>{p.name}</button></span>{gws.map((g) => <span role="cell" key={g}><Fx team={p.team} gw={g} /></span>)}</div>) : run.map(({ c }) => <div role="row" key={c.id}><span role="rowheader" style={wide(c.name)}><button type="button" onClick={() => nav({ sheet: `club-${c.id}` })}>{c.name}</button></span>{gws.map((g) => <span role="cell" key={g}><Fx team={c.id} gw={g} /></span>)}</div>)}</div>
    {who === "mine" && !own.length && <p className="two">Load your team to see its fixtures.</p>}<p className="two small">Colours are FPL&apos;s own ratings: <span className="fx f2">easy</span> <span className="fx f3">medium</span> <span className="fx f4">hard</span></p></Sheet>;
}
/** Strongest players and weak spots in the squad the person owns. */
export function Analysis() {
  const { s, m, club } = useApp(), a = m.squad.length ? analyse(s, m) : null, n = s.forecast.gws.length;
  const people = (l: Rated[], none: string) => (l.length ? <ul>{l.map((x) => <li key={x.id}><Row id={x.id} className="tall" sub={x.why}><b className="num">{x.xp.toFixed(0)}</b></Row></li>)}</ul> : <p className="two">{none}</p>);
  return <Sheet tall cap={<><Title>Team analysis</Title><p className="two">Points expected, next {n > 1 ? `${n} gameweeks` : "gameweek"}</p></>}>
    {!a ? <p>Load your team first.</p> : <><h2>Strongest</h2>{people(a.strong, "Nobody ranks in the top 15% for his position.")}<h2>Weak spots</h2>{people(a.weak, "None. Nobody is flagged, unlikely to start or in the bottom half.")}
      <p className="two small">Ranks compare players likely to start in the same position.{a.full.length > 0 && ` You have ${plural(s.rules.clubLimit, "player")} from ${list(a.full.map((r) => club(r.club).name))}, which is the limit.`}</p></>}</Sheet>;
}
