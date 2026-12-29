"use client";
import { useMemo, useState } from "react";
import { advise } from "@/lib/advice";
import { pointsFrom } from "@/lib/decision";
import { flagged, Name, Pitch, Seg, Status, int, money, pct, plural, pt, signed } from "./bits";
import { useApp } from "./state";

export function Today() {
  const { s, m, now, source, setSource, go, player, time, addLog, log } = useApp();
  const [h, setH] = useState(1), [out, setOut] = useState(0), [inn, setIn] = useState(0), minute = Math.floor(now / 60_000) * 60_000;
  const gws = source === "fpl" ? s.forecast.gws.slice(0, 1) : s.forecast.gws.slice(0, h);
  const a = useMemo(() => { try { return { ok: advise(s, m, source, gws, minute, out && inn ? { out, in: inn } : undefined), err: null }; } catch (e) { return { ok: null, err: e instanceof Error ? e.message : "The comparison failed." }; } // eslint-disable-next-line react-hooks/exhaustive-deps -- gws is derived from h and source
  }, [s, m, source, h, minute, out, inn]);
  if (!m.squad.length) return <section className="panel"><h1>Should you make the transfer?</h1><p>Add your 15 players and FPL Z compares every legal transfer with keeping your squad.</p><div className="row"><button type="button" className="primary" onClick={() => go("team")}>Add your team</button><button type="button" onClick={() => go("market")}>Browse players</button></div><Watch /></section>;
  if (!a.ok) return <section className="panel"><h1>No comparison yet</h1><p className="note warn">{a.err}</p><div className="row"><button type="button" onClick={() => go("team")}>Check your team</button>{source === "fpl" && <button type="button" onClick={() => setSource("fplz")}>Use the FPL Z forecast</button>}</div></section>;
  const { decision: d, hold, top, options } = a.ok;
  if (d.verdict === "blocked") return <section className="panel"><h1>No advice right now</h1><ul className="list">{d.missing_inputs.map((x) => <li key={x}>{x}</li>)}</ul><div className="row"><button type="button" className="primary" onClick={() => go("team")}>Review your team</button></div></section>;
  const pts = pointsFrom(s, source), g = gws[0], lineup = d.verdict !== "hold" && top ? top.lineup : hold!.lineups[g], incoming = top ? player(top.move.in) : null, already = log.some((e) => e.gw === g && e.headline === d.headline && e.forecastNet === d.net_gain);
  const save = () => addLog({ id: crypto.randomUUID(), savedAt: new Date().toISOString(), gw: g, verdict: d.verdict, headline: d.headline, out: top ? player(top.move.out)!.name : null, in: incoming?.name ?? null, hit: d.incremental_hit ?? 0, forecastNet: d.net_gain, source: d.projection_version, hold: hold!.lineups[g], plan: top?.lineup ?? null });
  return <>
    <div className="row between"><Seg label="Gameweeks compared" value={source === "fpl" ? 1 : h} options={source === "fpl" ? [[1, `GW${g}`]] : [[1, `GW${g}`], [3, "Next 3"], [6, "Next 6"]]} onChange={setH} /><Seg label="Forecast used" value={source} options={[["fplz", "FPL Z forecast"], ["fpl", "FPL estimate"]]} onChange={setSource} /></div>
    <div className="two"><section className="panel" aria-live="polite">
      <h1 className="verdict">{d.headline}</h1>
      {top && <><ul className="list">{d.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
        <dl className="sum"><div><dt>Hold, best XI with captain</dt><dd>{pt(hold!.points)}</dd></div><div><dt>{player(top.move.out)!.name} out, {incoming!.name} in</dt><dd>{pt(d.plan_points_before_hits)}</dd></div><div><dt>Change before costs</dt><dd>{signed(top.gross)}</dd></div><div><dt>Transfer cost</dt><dd>{top.hit ? `−${top.hit}.0` : "Free"}</dd></div><div className="total"><dt>Compared with holding</dt><dd className={top.net > 0 ? "good" : "bad"}>{signed(top.net)}</dd></div></dl>
        <p className="muted">{money(d.cash_left_tenths!)} left in the bank. {d.simulation && `In ${int(d.simulation.sims)} simulated ${gws.length > 1 ? "runs" : "gameweeks"} the move beat holding ${pct(d.simulation.pBetter)} of the time, and the middle 80% of results ran from ${signed(d.simulation.low)} to ${signed(d.simulation.high)}.`}</p></>}
      <div className="row"><button type="button" className="primary" onClick={save} disabled={already}>{already ? "Saved to your record" : "Save this decision"}</button><button type="button" onClick={() => go("planner")}>Plan ahead</button></div>
    </section><Pitch l={lineup} xp={(i) => pts(i, g)} added={top && d.verdict !== "hold" ? [top.move.in] : []} label={`Best XI for gameweek ${g}`} /></div>
    <div className="two even"><section className="panel"><h2>What could change this</h2><ul className="list">{[...d.would_change, ...d.missing_inputs].map((x) => <li key={x}>{x}</li>)}</ul><h3>Limits</h3><ul className="list">{d.risks.map((x) => <li key={x}>{x}</li>)}</ul></section>
      <section className="panel"><h2>Compare another move</h2><div className="row end"><label>Sell<select value={out} onChange={(e) => { setOut(Number(e.target.value)); setIn(0); }}><option value={0}>Best option</option>{m.squad.map((o) => <option key={o.id} value={o.id}>{player(o.id)?.name}</option>)}</select></label>{!!out && <label>Buy<select value={inn} onChange={(e) => setIn(Number(e.target.value))}><option value={0}>Choose a player</option>{(() => { const o = m.squad.find((x) => x.id === out)!, po = player(out)!; return s.players.filter((p) => p.pos === po.pos && p.eligible && p.cost <= o.sell + m.bank && !m.squad.some((x) => x.id === p.id)).sort((x, y) => (pts(y.id, g) ?? 0) - (pts(x.id, g) ?? 0)).slice(0, 80).map((p) => <option key={p.id} value={p.id}>{p.name} {money(p.cost)}, {pt(pts(p.id, g))} pts{flagged(p) ? " (flagged)" : ""}</option>); })()}</select></label>}{!!out && <button type="button" className="quiet" onClick={() => { setOut(0); setIn(0); }}>Reset</button>}</div>
        <h3>Next best moves</h3>{options.length ? <ul className="list">{options.filter((o, i, all) => o !== top && all.findIndex((x) => x.move.in === o.move.in) === i && o.move.in !== top?.move.in && (!out || o.move.out === out)).slice(0, 4).map((o) => <li key={`${o.move.out}-${o.move.in}`} className="row between"><span className="row"><span>{player(o.move.out)!.name} to</span><Name id={o.move.in} /></span><span className="num">{signed(o.net)}, {money(o.bank)} left</span></li>)}</ul> : <p>No legal replacements for your budget.</p>}</section></div>
    <Watch />
    <p className="muted small">Deadline {time(s.deadline)}. {m.origin}. {plural(m.free, "free transfer")} left.</p>
  </>;
}
function Watch() {
  const { s, m, time } = useApp(), popular = [...s.players].filter((p) => flagged(p) && (p.owned ?? 0) >= 5).sort((a, b) => (b.owned ?? 0) - (a.owned ?? 0)).slice(0, 6), watched = s.players.filter((p) => m.watch.includes(p.id));
  return <div className="two even"><section className="panel"><h2>Popular players with a flag</h2>{popular.length ? <ul className="list">{popular.map((p) => <li key={p.id}><div className="row between"><Name id={p.id} /><span className="num">{pt(p.owned)}% own</span></div><p className="muted small">{p.news || "FPL gives no detail"}{p.newsAdded ? `, updated ${time(p.newsAdded)}` : ""}</p></li>)}</ul> : <p className="muted">Nobody owned by 5% or more is flagged.</p>}</section>
    <section className="panel"><h2>Your watchlist</h2>{watched.length ? <ul className="list">{watched.map((p) => <li key={p.id} className="row between"><Name id={p.id} /><span className="num">{money(p.cost)}{p.costEvent ? ` (${p.costEvent > 0 ? "+" : "−"}£${Math.abs(p.costEvent / 10).toFixed(1)}m this week)` : ""} {!flagged(p) && <Status p={p} />}</span></li>)}</ul> : <p className="muted">Open a player and choose Watch to follow their price and fitness here.</p>}</section></div>;
}
