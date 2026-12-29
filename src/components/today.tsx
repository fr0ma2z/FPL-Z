"use client";
import { useMemo, useState } from "react";
import { advise, squadLines } from "@/lib/advice";
import { pointsFrom } from "@/lib/decision";
import { STAT } from "@/lib/stats";
import { flagged, Name, Pitch, Seg, Shirt, Status, int, money, pct, plural, pt, signed } from "./bits";
import { NewWeek, Welcome } from "./import";
import { SquadTable, Suggestions } from "./squad";
import { useApp } from "./state";

export function Today() {
  const { s, m, now, source, setSource, go, player, time, addLog, log } = useApp();
  const [h, setH] = useState(1), [out, setOut] = useState(0), [inn, setIn] = useState(0), minute = Math.floor(now / 60_000) * 60_000;
  const gws = source === "fpl" ? s.forecast.gws.slice(0, 1) : s.forecast.gws.slice(0, h);
  const a = useMemo(() => { try { return { ok: advise(s, m, source, gws, minute, out && inn ? { out, in: inn } : undefined), err: null }; } catch (e) { return { ok: null, err: e instanceof Error ? e.message : "The comparison failed." }; } // eslint-disable-next-line react-hooks/exhaustive-deps -- gws is derived from h and source
  }, [s, m, source, h, minute, out, inn]);
  if (!m.squad.length) return <><Welcome /><Watch /></>;
  if (!a.ok) return <section className="panel"><h1>No comparison yet</h1><p className="note warn">{a.err}</p><div className="row"><button type="button" onClick={() => go("team")}>Check your team</button>{source === "fpl" && <button type="button" onClick={() => setSource("fplz")}>Use the FPL Z forecast</button>}</div></section>;
  const { decision: d, hold, top, options } = a.ok;
  if (d.verdict === "blocked") return <section className="panel"><h1>No advice right now</h1><ul className="list">{d.missing_inputs.map((x) => <li key={x}>{x}</li>)}</ul><div className="row"><button type="button" className="primary" onClick={() => go("team")}>Review your team</button></div></section>;
  const lines = squadLines(m, hold!, options, gws[0], d.verdict !== "hold" && !out), pts = pointsFrom(s, source), g = gws[0], lineup = d.verdict !== "hold" && top ? top.lineup : hold!.lineups[g], incoming = top ? player(top.move.in) : null, already = log.some((e) => e.gw === g && e.headline === d.headline && e.forecastNet === d.net_gain);
  const save = () => addLog({ id: crypto.randomUUID(), savedAt: new Date().toISOString(), gw: g, verdict: d.verdict, headline: d.headline, out: top ? player(top.move.out)!.name : null, in: incoming?.name ?? null, hit: d.incremental_hit ?? 0, forecastNet: d.net_gain, source: d.projection_version, hold: hold!.lineups[g], plan: top?.lineup ?? null });
  const act = d.verdict !== "hold" && !!top, o = top ? player(top.move.out)! : null;
  const mine = m.picked, held = new Set(m.squad.map((x) => x.id)), was = mine?.lineup, names = (l: number[]) => l.map((i) => player(i)!.name).join(", ");
  const starts = was ? lineup.xi.filter((i) => !was.xi.includes(i)) : act ? [top!.move.in] : [], drops = was ? was.xi.filter((i) => !lineup.xi.includes(i)) : [];
  const same = !!was && was.xi.every((i) => held.has(i)), kept = same ? was!.xi.reduce((a, i) => a + (pts(i, g) ?? 0), pts(was!.captain, g) ?? 0) : null, Verdict = was ? "h2" : "h1";
  return <><NewWeek />{mine && <Picked />}
    <section className="hero"><div className="hero-main" aria-live="polite">
      <Seg label="Gameweeks compared" value={source === "fpl" ? 1 : h} options={source === "fpl" ? [[1, `GW${g}`]] : [[1, `GW${g}`], [3, "Next 3"], [5, "Next 5"]]} onChange={setH} />
      <div><Verdict className="verdict">{d.headline}</Verdict>
        {top && <div className="swap"><div className="gone"><Shirt id={o!.id} /><p><span className="muted small">{act ? "Out" : "Closest swap, out"}</span><b>{o!.name}</b></p></div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg><div><Shirt id={incoming!.id} on={act} /><p><span className="muted small">In</span><b>{incoming!.name}</b></p></div></div>}
        {top && <p className="gain"><b>{signed(top.net)}</b><span>expected points against keeping your team, {gws.length > 1 ? `next ${gws.length} gameweeks` : `Gameweek ${g}`}</span></p>}</div>
      <div><div className="row"><button type="button" className="primary" onClick={save} disabled={already}>{already ? "Saved to your record" : "Save this decision"}</button><button type="button" onClick={() => go("planner")}>Plan ahead</button></div></div>
    </div><div className="team"><div><h2>Suggested Gameweek {g} team</h2>{was ? <p>{starts.length ? <>Start <b>{names(starts)}</b>. {act ? "Bench or sell" : "Bench"} <b>{names(drops)}</b>.</> : `The same eleven as Gameweek ${mine.gw}.`} {lineup.captain === was.captain ? `${player(lineup.captain)!.name} stays captain.` : `Captain ${player(lineup.captain)!.name} instead of ${player(was.captain)?.name}.`}{kept != null && ` Forecast ${pt(lineup.score)} points, against ${pt(kept)} for your Gameweek ${mine.gw} eleven.`}</p> : <p>The strongest eleven from {act ? "your squad after the move" : "your squad"}.</p>}</div><Pitch l={lineup} xp={(i) => pts(i, g)} added={starts} label={`Suggested team for gameweek ${g}`} /></div></section>
    <h2>Suggestions for your squad</h2>
    <div className="three"><section className="panel"><h3>{act ? "Why make this move" : "Why keep your team"}</h3>
      {top && <><p>{d.reasons.join(" ")}</p><dl className="sum"><div><dt>Keep your team</dt><dd>{pt(hold!.points)}</dd></div><div><dt>{incoming!.name} for {o!.name}</dt><dd>{pt(d.plan_points_before_hits)}</dd></div><div><dt>Change</dt><dd>{signed(top.gross)}</dd></div><div><dt>Transfer cost</dt><dd>{top.hit ? `−${top.hit}.0` : "Free"}</dd></div><div className="total"><dt>Net gain</dt><dd className={top.net > 0 ? "good" : "bad"}>{signed(top.net)}</dd></div></dl>
        <p className="muted small">{d.simulation && `Better than keeping your team in ${pct(d.simulation.pBetter)} of ${int(d.simulation.sims)} simulations. Most results fell between ${signed(d.simulation.low)} and ${signed(d.simulation.high)}. `}{money(d.cash_left_tenths!)} left in the bank.</p></>}</section>
      <Suggestions hold={hold!} lines={lines} act={act} /></div>
    <SquadTable lines={lines} />
    <div className="two"><section className="panel"><h3>What could change this</h3><ul className="list">{[...d.would_change, ...d.missing_inputs].map((x) => <li key={x}>{x}</li>)}</ul><h3>Limits</h3><ul className="list">{d.risks.map((x) => <li key={x}>{x}</li>)}</ul></section>
      <section className="panel"><h3>Compare another move</h3><div className="row end"><label>Sell<select value={out} onChange={(e) => { setOut(Number(e.target.value)); setIn(0); }}><option value={0}>Best option</option>{m.squad.map((o) => <option key={o.id} value={o.id}>{player(o.id)?.name}</option>)}</select></label>{!!out && <label>Buy<select value={inn} onChange={(e) => setIn(Number(e.target.value))}><option value={0}>Choose a player</option>{(() => { const o = m.squad.find((x) => x.id === out)!, po = player(out)!; return s.players.filter((p) => p.pos === po.pos && p.eligible && p.cost <= o.sell + m.bank && !m.squad.some((x) => x.id === p.id)).sort((x, y) => (pts(y.id, g) ?? 0) - (pts(x.id, g) ?? 0)).slice(0, 80).map((p) => <option key={p.id} value={p.id}>{p.name} {money(p.cost)}, {pt(pts(p.id, g))} pts{flagged(p) ? " (flagged)" : ""}</option>); })()}</select></label>}{!!out && <button type="button" className="quiet" onClick={() => { setOut(0); setIn(0); }}>Reset</button>}</div>
        <p className="muted small">Next best moves</p>{options.length ? <ul className="list">{options.filter((o, i, all) => o !== top && all.findIndex((x) => x.move.in === o.move.in) === i && o.move.in !== top?.move.in && (!out || o.move.out === out)).slice(0, 4).map((o) => <li key={`${o.move.out}-${o.move.in}`} className="row between"><span className="row"><span>{player(o.move.out)!.name} to</span><Name id={o.move.in} /></span><span className="num">{signed(o.net)}, {money(o.bank)} left</span></li>)}</ul> : <p>No legal replacements for your budget.</p>}</section></div>
    <Watch />
    <div className="row between"><Seg label="Forecast used" value={source} options={[["fplz", "FPL Z forecast"], ["fpl", "FPL estimate"]]} onChange={setSource} /></div>
    {!!m.recent?.length && <p className="muted small">Your last transfers: {m.recent.slice(0, 3).map((x) => `${player(x.out)?.name ?? "a former player"} to ${player(x.in)?.name ?? "a former player"} for GW${x.gw}`).join(", ")}.</p>}
    <p className="muted small">Deadline {time(s.deadline)}. {m.origin}. {money(m.bank)} in the bank and {plural(m.free, "free transfer")}{m.confirmed ? "" : m.recent?.length ? ", worked out from your FPL history" : ", a guess until you check it on My team"}.</p>
  </>;
}
/** The team as FPL has it. Nothing here comes from the forecast. */
function Picked() {
  const { s, m, player, club, go } = useApp(), p = m.picked!, l = p.lineup, live = p.gw === s.currentGw;
  const under = (id: number) => { const q = player(id)!, f = s.fixtures.filter((x) => x.gw === p.gw && (x.home === q.team || x.away === q.team)), pts = STAT.get("event_points")!.get(q, s);
    if (live && pts != null && f.some((x) => x.started)) return `${pts * (id === l.captain ? p.captainX : 1)} pts`;
    return f.map((x) => `${club(x.home === q.team ? x.away : x.home).short} ${x.home === q.team ? "H" : "A"}`).join(", ") || "No game"; };
  return <section className="team mine"><div><h1>Your Gameweek {p.gw} team</h1><p>As you picked it on FPL. <b>{player(l.captain)!.name}</b> is captain and <b>{player(l.vice)!.name}</b> is vice. You have {money(m.bank)} in the bank{(m.confirmed || !!m.recent?.length) && <> and {plural(m.free, "free transfer")} for Gameweek {s.nextGw}</>}.</p><div><button type="button" onClick={() => go("team")}>See the team analysis</button></div></div><Pitch l={l} xp={under} label={`Your gameweek ${p.gw} team`} /></section>;
}
function Watch() {
  const { s, m, time } = useApp(), popular = [...s.players].filter((p) => flagged(p) && (p.owned ?? 0) >= 5).sort((a, b) => (b.owned ?? 0) - (a.owned ?? 0)).slice(0, 6), watched = s.players.filter((p) => m.watch.includes(p.id));
  return <div className="two"><section className="panel"><h3>Popular players with a flag</h3>{popular.length ? <ul className="list">{popular.map((p) => <li key={p.id}><div className="row between"><Name id={p.id} /><span className="num">{pt(p.owned)}% own</span></div><p className="muted small">{p.news || "FPL gives no detail"}{p.newsAdded ? `, updated ${time(p.newsAdded)}` : ""}</p></li>)}</ul> : <p className="muted">Nobody owned by 5% or more is flagged.</p>}</section>
    <section className="panel"><h3>Your watchlist</h3>{watched.length ? <ul className="list">{watched.map((p) => <li key={p.id} className="row between"><Name id={p.id} /><span className="num">{money(p.cost)}{p.costEvent ? ` (${p.costEvent > 0 ? "+" : "−"}£${Math.abs(p.costEvent / 10).toFixed(1)}m this week)` : ""} {!flagged(p) && <Status p={p} />}</span></li>)}</ul> : <p className="muted">Open a player and choose Watch to follow their price and fitness here.</p>}</section></div>;
}
