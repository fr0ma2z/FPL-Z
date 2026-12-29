"use client";
import { useMemo } from "react";
import { analyse, type Rated } from "@/lib/analysis";
import { span } from "@/lib/window";
import { Back, plural, pt, Run, Who } from "./bits";
import { useApp } from "./state";
/** Strongest players and weak spots in the squad the person owns. */
export function TeamAnalysis() {
  const { s, m, club, go } = useApp(), a = useMemo(() => (m.squad.length ? analyse(s, m) : null), [s, m]), gws = s.forecast.gws;
  if (!a) return <><Back to="today">My team</Back><section className="panel"><p>Load your team first.</p><div><button type="button" className="primary" onClick={() => go("today")}>Load my team</button></div></section></>;
  const people = (l: Rated[], none: string) => (l.length ? <ul className="people">{l.map((x) => <li key={x.id}><Who id={x.id} sub={<>{x.why}<Run team={s.players.find((p) => p.id === x.id)!.team} gws={gws} /></>} /><b className="num big-num">{pt(x.xp)}</b></li>)}</ul> : <p>{none}</p>);
  return <><Back to="today">My team</Back><div className="head"><div><h1>Team analysis</h1><p className="muted">Expected points, {span(gws)}</p></div></div>
    <section className="block"><h2>Strongest</h2>{people(a.strong, "Nobody ranks in the top 15% for their position.")}</section>
    <section className="block"><h2>Weak spots</h2>{people(a.weak, "None. Nobody is flagged, unlikely to start or in the bottom half.")}</section>
    {a.full.length > 0 && <p className="muted small">You have {plural(s.rules.clubLimit, "player")} from {a.full.map((r) => club(r.club).name).join(" and ")}, which is the limit.</p>}
    <p className="muted small">Ranks compare players likely to start in the same position.</p></>;
}
