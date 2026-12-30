"use client";
import { useEffect, useState } from "react";
import { dropTransfer, settled } from "@/lib/answer";
import { score, type Official } from "@/lib/score";
import type { Pos } from "@/lib/types";
import { Door, Fx, int, money, plural, Row, Swap } from "./bits";
import { nav } from "./nav";
import { Round, useMen, type BarProps, type Scene } from "./pitch";
import { Icon, Sheet, Title } from "./shell";
import { OFFLINE, useApp } from "./state";
import { useAnswer } from "./work";

/** The one blue button. On every tab it leads to the same place: the best move for the next gameweek. */
export function useGo(): BarProps["go"] {
  const { s, m, refresh, busy } = useApp(), a = useAnswer(), open = () => nav({ over: "suggestions" });
  if (!m.squad.length) return { text: "Add team", onClick: () => nav({ view: null }) };
  if (a.state === "blocked") return m.squad.length === 15 ? { text: busy ? "Refreshing" : "Refresh", onClick: refresh, off: busy } : { text: "Finish team", onClick: () => nav({ over: "team" }) };
  return a.state === "ready" && m.set?.gw === a.r.gw && settled(a.r) ? { text: `GW${s.nextGw} ready`, icon: "ok", onClick: open } : { text: "Best move", icon: "go", onClick: open, say: ` for Gameweek ${s.nextGw}` };
}
/** When the app last looked at FPL, and what is wrong if it could not. */
export function useFresh() {
  const { s, time, fail } = useApp(), at = s.sources.map((x) => x.retrievedAt).filter((x) => x != null).sort().at(-1) ?? s.asOf, old = fail != null || s.sources.some((x) => x.stale);
  return { at: time(at, "short"), bad: old ? (fail === OFFLINE ? "You are offline" : "FPL is not answering") : null };
}
/** One line: what the forecast has learned from, and when it last looked at FPL. */
export function Learned({ onClick }: { onClick: () => void }) {
  const { s, mode } = useApp(), { at, bad } = useFresh();
  return <button type="button" className="learned" onClick={onClick}><b className={bad ? "bad" : undefined}>{bad ?? (mode === "demo" ? "Invented data" : `Learned from ${plural(s.learned.matches, "match", "matches")}`)}</b><span>{bad ? "Data from" : "Updated"} {at}<Icon name="go" /></span></button>;
}
/** Official points and minutes, needed only after the last whistle to count FPL's automatic substitutions. */
export function useOfficial(gw: number, on: boolean): Official | null {
  const { mode } = useApp(), key = `${mode}:${gw}`, [got, set] = useState<{ key: string; points: Official } | null>(null);
  useEffect(() => { if (!on) return; let live = true; void fetch(`/api/results/${gw}?mode=${mode}`).then((r) => (r.ok ? r.json() : null)).then((x) => { if (live && x) set({ key, points: x.points }); }, () => {}); return () => { live = false; }; }, [on, gw, mode, key]);
  return got?.key === key ? got.points : null;
}
const useScore = () => { const { s, m } = useApp(), p = m.picked, over = !!p && s.fixtures.filter((f) => f.gw === p.gw).every((f) => f.finished), official = useOfficial(p?.gw ?? 0, over); return p ? score(s, p, official) : null; };
/** My team: exactly as FPL has it, with the points it has scored. Nothing on it comes from the forecast, unless there are no published picks. */
export function useHome(late: string): Scene {
  const { s, m, player, mode, time } = useApp(), men = useMen(), a = useAnswer(), go = useGo(), { at, bad } = useFresh(), r = useScore(), [hello, setHello] = useState(mode === "live"), p = m.picked;
  // For a moment after opening it says what it has learned from. Then the gameweek takes the line.
  useEffect(() => { const t = setTimeout(() => setHello(false), 2600); return () => clearTimeout(t); }, []);
  const wrong = bad ? `${bad}. Data from ${at}` : a.state === "blocked" ? a.why[0] : late, bar = { tab: "today", tabs: true, go }, tools = <Round icon="more" label="Menu" onClick={() => nav({ sheet: "menu" })} />, learned = hello && !wrong ? `Learned from ${plural(s.learned.matches, "match", "matches")}` : "";
  if (p && r) {
    const e = s.events.find((x) => x.id === p.gw), first = s.fixtures.filter((f) => f.gw === p.gw && f.kickoff).map((f) => f.kickoff!).sort()[0], l = p.lineup;
    const line = r.state === "before" ? (first ? `first match ${time(first, "day")}` : "no match yet") : r.on || r.left ? [r.on && `${r.on} playing now`, r.left && `${r.on ? r.left : plural(r.left, "player")} to play`].filter(Boolean).join(", ") : e?.average ? `the average is ${e.average}` : r.state === "done" ? "final score" : "all played";
    return { id: `home ${wrong || learned}`, title: plural(r.total, "point"), sub: wrong || learned || `Gameweek ${p.gw}, ${line}`, open: () => nav({ sheet: "score" }), tools, bar,
      men: men(l.xi, l.bench, (id) => { const v = r.points.get(id), team = player(id).team; return { arm: id === l.captain ? "C" : id === l.vice ? "V" : undefined, under: v == null ? <Fx team={team} gw={p.gw} /> : <><span className="fx pts">{v} {v === 1 ? "pt" : "pts"}</span><Fx team={team} gw={p.gw} left /></> }; }) };
  }
  // A squad typed in by hand has no published picks, so the app shows its own eleven and says so.
  const l = a.state === "ready" ? (a.r.was ?? a.r.advice.hold!.lineups[a.r.gw]) : null, ids = m.squad.map((o) => o.id), want: Record<Pos, number> = { 1: 1, 2: 4, 3: 4, 4: 2 }, xi = l?.xi ?? ids.filter((id) => want[player(id).pos]-- > 0);
  return { id: `hand ${wrong || !!l}`, title: l ? `${Math.round(l.score)} points` : "Your squad", sub: l ? `Expected in Gameweek ${s.nextGw} from your best eleven` : m.squad.length < 15 ? `${m.squad.length} of 15 players` : wrong || "Working out your best eleven", tools, bar, men: men(xi, l?.bench ?? ids.filter((i) => !xi.includes(i)).slice(0, 4), (id) => ({ arm: id === l?.captain ? "C" : undefined, under: <Fx team={player(id).team} gw={s.nextGw!} /> })) };
}
/** Money, free transfers and what they have already done for the next gameweek. FPL hides new transfers until the deadline, so they are added here. */
export function Purse({ go }: { go: () => void }) {
  const { s, m, setM, player } = useApp(), done = (m.recent ?? []).filter((x) => x.gw === s.nextGw), name = (i: number) => player(i).name; if (m.squad.length !== 15 || !s.nextGw) return null;
  return <>{done.map((x, i) => <div className="li" key={x.time + x.in}><Swap out={name(x.out)} into={name(x.in)} /><span className="end">{!i && x.was ? <button type="button" className="plain-button" onClick={() => setM(dropTransfer)}>Undo</button> : <span className="two small">Made</span>}</span></div>)}<Door title="I made a transfer on FPL" sub={`${money(m.bank)} in the bank, ${plural(m.free, "free transfer")}`} onClick={go} /></>;
}

/** Every point so far, and where the team stands in the whole game. */
export function ScoreSheet() {
  const { m } = useApp(); return m.picked ? <Scored /> : <Sheet cap={<Title>Points</Title>}><p>Load your FPL team to see its points.</p></Sheet>;
}
function Scored() {
  const { s, m, player } = useApp(), p = m.picked!, r = useScore()!, e = s.events.find((x) => x.id === p.gw), l = p.lineup, on = l.xi.filter((i) => r.points.get(i) != null).sort((a, b) => r.points.get(b)! - r.points.get(a)!), z = m.season;
  return <Sheet tall cap={<><p className="two">Gameweek {p.gw}</p><Title>{plural(r.total, "point")}</Title></>}>
    <dl className="pairs">{e?.average ? <div><dt>Average of all managers</dt><dd>{e.average}</dd></div> : null}{z && <div><dt>Your season</dt><dd>{int(z.points)} points</dd></div>}{z?.rank && <div><dt>Overall rank</dt><dd>{int(z.rank)}</dd></div>}</dl>
    {on.length > 0 && <><h2>Who scored</h2><ul>{on.map((i) => <li key={i}><Row id={i} marks={i === l.captain ? <span className="c" role="img" aria-label="Captain">C</span> : null}><b className="num">{r.points.get(i)}</b></Row></li>)}</ul></>}
    <p className="two small">{r.state === "playing" ? `${r.on ? `${plural(r.on, "player")} on the pitch now. ` : ""}${r.left ? `${plural(r.left, "player")} still to play. ` : ""}Bonus points and automatic substitutions are added after the last match.` : r.state === "done" ? `Automatic substitutions are counted. ${player(l.captain).name} was captain.` : "The gameweek has not started."}</p></Sheet>;
}
