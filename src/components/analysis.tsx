"use client";
import { useMemo } from "react";
import { advise } from "@/lib/advice";
import { analyse, type Rated, type Run } from "@/lib/analysis";
import { Name, pct, pt, signed } from "./bits";
import { useApp } from "./state";

/** Strengths, weak spots, fixtures and next steps for the squad the person owns. */
export function TeamAnalysis() {
  const { s, m, now, player, club } = useApp(), minute = Math.floor(now / 60_000) * 60_000, n = s.forecast.gws.length;
  const a = useMemo(() => analyse(s, m), [s, m]);
  const steps = useMemo(() => [1, n].map((h) => { try { const { decision: d, top } = advise(s, m, "fplz", s.forecast.gws.slice(0, h), minute); return { h, d, top }; } catch { return null; } }), [s, m, minute, n]);
  const names = (l: number[]) => l.map((i) => player(i)?.name).join(", ");
  const people = (l: Rated[], none: string) => (l.length ? <ul className="list">{l.map((x) => <li key={x.id}><div className="row between"><Name id={x.id} /><b className="num">{pt(x.xp)}</b></div><p className="muted small">{x.why}</p></li>)}</ul> : <p>{none}</p>);
  const runs = (l: Run[]) => <ul className="list">{l.map((r) => <li key={r.club}><div className="row between"><span>{club(r.club).name}</span><b className="num">{r.difficulty.toFixed(1)}</b></div><p className="muted small">{names(r.owned)}</p></li>)}</ul>;
  return <section className="stack" aria-label="Team analysis"><div><h2>Team analysis</h2><p className="muted">Expected points are FPL Z&apos;s forecast for the next {n} gameweeks. Ranks compare players likely to start in the same position.</p></div>
    <div className="two"><section className="panel"><h3>Your strongest players</h3>{people(a.strong, "Nobody ranks in the top 15% for their position.")}</section>
      <section className="panel"><h3>Weak spots</h3>{people(a.weak, "Nobody is flagged, unlikely to start or in the bottom half for their position.")}</section>
      <section className="panel"><h3>Fixtures</h3><p className="muted small">Average FPL difficulty over the next {n} gameweeks, from 1 (easy) to 5 (hard).</p><h4>Easiest</h4>{runs(a.easy)}<h4>Hardest</h4>{runs(a.hard)}</section>
      <section className="panel"><h3>What to do next</h3><ul className="list">{steps.map((x) => x && <li key={x.h}><p><b>{x.h === 1 ? `Gameweek ${s.nextGw}` : `Next ${x.h} gameweeks`}</b></p><p>{x.d.headline}.</p>{x.top && x.d.simulation && <p className="muted small">{x.d.verdict === "hold" ? "Closest swap" : "This move"}: {player(x.top.move.in)!.name} for {player(x.top.move.out)!.name}, {signed(x.top.net)} points, better in {pct(x.d.simulation.pBetter)} of simulations.{x.h > 1 && x.d.reasons.find((r) => r.includes("buy the same player back")) ? ` ${x.d.reasons.find((r) => r.includes("buy the same player back"))}` : ""}</p>}</li>)}
        {a.full.length > 0 && <li><p>You are at the club limit for {a.full.map((r) => club(r.club).name).join(" and ")}, so another player from there means selling one first.</p></li>}
        {a.nextChips && <li><p>You have no chips now. The next set opens in Gameweek {a.nextChips}.</p></li>}</ul></section></div></section>;
}
