"use client";
import { useEffect, useState } from "react";
import { dropTransfer, settled, swaps } from "@/lib/answer";
import type { Answer } from "@/lib/answer";
import { score, type Official } from "@/lib/score";
import { Bones, Door, Fx, int, money, plural, Row, Squad, Swap } from "./bits";
import { nav } from "./nav";
import { Act, Icon, Screen, Sheet, Title } from "./shell";
import { OFFLINE, useApp } from "./state";
import { useAnswer } from "./work";

/** What is left to do, in a few words. */
export function todo(r: Answer, xp: (id: number) => number): string {
  if (settled(r)) return "Nothing to change"; const n = swaps(r, xp).length, cap = !!r.was && r.was.captain !== r.lineup.captain;
  return [r.act ? "1 transfer" : "No transfer", n ? plural(n, "change") : cap ? "new captain" : ""].filter(Boolean).join(", ");
}
/** The blue button on My team and Plan. It always leads to the next gameweek. */
export function NextMove() {
  const { s, m, time, xp, refresh, busy } = useApp(), a = useAnswer();
  if (a.state === "blocked") return m.squad.length === 15 ? <Act sub={a.why[0]} onClick={refresh} disabled={busy}>{busy ? "Refreshing" : "Refresh"}</Act> : <Act sub={a.why[0]} onClick={() => nav({ over: "team" })}>Finish your team</Act>;
  const by = s.deadline ? time(s.deadline, "day") : "", ready = a.state === "ready" && m.set?.gw === a.r.gw && settled(a.r);
  return <Act onClick={() => nav({ over: "suggestions" })} sub={ready ? `Your team is set. Deadline ${by}` : a.state === "ready" ? `${todo(a.r, xp)}, by ${by}` : `Deadline ${by}`}>{ready ? `Gameweek ${s.nextGw} is ready` : `Gameweek ${s.nextGw} suggestions`}</Act>;
}
/** One line: what the forecast has learned from, and when it last looked at FPL. */
export function Learned() {
  const { s, mode, time, fail } = useApp(), at = s.sources.map((x) => x.retrievedAt).filter((x) => x != null).sort().at(-1) ?? s.asOf, old = fail != null || s.sources.some((x) => x.stale);
  return <button type="button" className="learned" onClick={() => nav({ over: "record" })}>{old ? <b className="bad">{fail === OFFLINE ? "You are offline" : "FPL is not answering"}</b> : <b>{mode === "demo" ? "Invented data" : `Learned from ${plural(s.learned.matches, "match", "matches")}`}</b>}<span>{old ? "Data from" : "Updated"} {time(at, "short")}<Icon name="go" /></span></button>;
}
/** Official points and minutes, needed only after the last whistle to count FPL's automatic substitutions. */
export function useOfficial(gw: number, on: boolean): Official | null {
  const { mode } = useApp(), key = `${mode}:${gw}`, [got, set] = useState<{ key: string; points: Official } | null>(null);
  useEffect(() => { if (!on) return; let live = true; void fetch(`/api/results/${gw}?mode=${mode}`).then((r) => (r.ok ? r.json() : null)).then((x) => { if (live && x) set({ key, points: x.points }); }, () => {}); return () => { live = false; }; }, [on, gw, mode, key]);
  return got?.key === key ? got.points : null;
}
const useScore = () => { const { s, m } = useApp(), p = m.picked!, over = s.fixtures.filter((f) => f.gw === p.gw).every((f) => f.finished), official = useOfficial(p.gw, over); return score(s, p, official); };
/** The team as FPL has it, with the points it has scored. Nothing on this list comes from the forecast. */
export function Home({ late }: { late: string }) {
  const { m } = useApp();
  return m.picked ? <Picked late={late} /> : <ByHand />;
}
function Picked({ late }: { late: string }) {
  const { s, m, player, time } = useApp(), p = m.picked!, r = useScore(), e = s.events.find((x) => x.id === p.gw), first = s.fixtures.filter((f) => f.gw === p.gw && f.kickoff).map((f) => f.kickoff!).sort()[0];
  const line = r.state === "before" ? (first ? `first match ${time(first, "day")}` : "no match yet") : r.left ? `${plural(r.left, "player")} to play` : e?.average ? `the average is ${e.average}` : r.state === "done" ? "final score" : "all your players are done";
  return <Screen title="My team" act={<NextMove />} hero={<button type="button" className="tell press" onClick={() => nav({ sheet: "score" })}><b className={`huge num${r.total > 99 ? " three" : ""}`}>{r.total}</b><span>points in Gameweek {p.gw}<br /><span className="two">{line}</span></span></button>}>
    <Learned />{late && <p className="note" style={{ marginTop: 12 }}>{late}</p>}
    <Squad l={p.lineup} end={(id) => { const v = r.points.get(id); return v == null ? <Fx team={player(id).team} gw={p.gw} /> : <><span className="fx pts">{v} {v === 1 ? "pt" : "pts"}</span><Fx team={player(id).team} gw={p.gw} left /></>; }} /><Purse /></Screen>;
}
/** A squad typed in by hand has no published picks, so the app shows its own eleven and says so. */
function ByHand() {
  const { s, m, player } = useApp(), a = useAnswer(), l = a.state === "ready" ? (a.r.was ?? a.r.advice.hold!.lineups[a.r.gw]) : null, gw = s.nextGw!;
  return <Screen title="My team" act={<NextMove />} hero={<div className="tell"><b className="huge num">{l ? Math.round(l.score) : m.squad.length}</b><span>{l ? "points expected" : `of ${15} players`}<br /><span className="two">{l ? `in Gameweek ${gw}, best eleven` : "in your squad"}</span></span></div>}>
    <Learned />{l ? <Squad l={l} end={(id) => <Fx team={player(id).team} gw={gw} />} /> : a.state === "busy" ? <Bones n={9} label="Working out your best eleven" /> : <ul className="squad">{m.squad.map((o) => <li key={o.id}><Row id={o.id}><Fx team={player(o.id).team} gw={gw} /></Row></li>)}</ul>}<Purse /></Screen>;
}
/** Money, free transfers and what they have already done for the next gameweek. FPL hides new transfers until the deadline, so they are added here. */
function Purse() {
  const { s, m, setM, player, setTrial } = useApp(), done = (m.recent ?? []).filter((x) => x.gw === s.nextGw), name = (i: number) => player(i).name; if (m.squad.length !== 15 || !s.nextGw) return null;
  return <><h2>Before Gameweek {s.nextGw}</h2>{done.map((x, i) => <div className="li" key={x.time + x.in}><Swap out={name(x.out)} into={name(x.in)} /><span className="end">{!i && x.was ? <button type="button" className="plain-button" onClick={() => setM(dropTransfer)}>Undo</button> : <span className="two small">Made</span>}</span></div>)}<Door last title="I made a transfer on FPL" sub={`${money(m.bank)} in the bank, ${plural(m.free, "free transfer")}`} onClick={() => { setTrial({ out: 0, in: 0, own: true }); nav({ sheet: "swap" }); }} /></>;
}

/** Every point so far, and where the team stands in the whole game. */
export function ScoreSheet() {
  const { m } = useApp(); return m.picked ? <Scored /> : <Sheet cap={<Title>Points</Title>}><p>Load your FPL team to see its points.</p></Sheet>;
}
function Scored() {
  const { s, m, player } = useApp(), p = m.picked!, r = useScore(), e = s.events.find((x) => x.id === p.gw), l = p.lineup, on = l.xi.filter((i) => r.points.get(i) != null).sort((a, b) => r.points.get(b)! - r.points.get(a)!), z = m.season;
  return <Sheet tall cap={<><p className="two">Gameweek {p.gw}</p><Title>{plural(r.total, "point")}</Title></>}>
    <dl className="pairs">{e?.average ? <div><dt>Average of all managers</dt><dd>{e.average}</dd></div> : null}{z && <div><dt>Your season</dt><dd>{int(z.points)} points</dd></div>}{z?.rank && <div><dt>Overall rank</dt><dd>{int(z.rank)}</dd></div>}</dl>
    {on.length > 0 && <><h2>Who scored</h2><ul>{on.map((i) => <li key={i}><Row id={i} marks={i === l.captain ? <span className="c" role="img" aria-label="Captain">C</span> : null}><b className="num">{r.points.get(i)}</b></Row></li>)}</ul></>}
    <p className="two small">{r.state === "playing" ? `${r.left ? `${plural(r.left, "player")} still to play. ` : ""}Bonus points and automatic substitutions are added after the last match.` : r.state === "done" ? `Automatic substitutions are counted. ${player(l.captain).name} was captain.` : "The gameweek has not started."}</p></Sheet>;
}
