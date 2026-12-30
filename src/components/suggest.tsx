"use client";
import { useMemo, useState, type ReactNode } from "react";
import { advise, lineupChanges, MIN_GAIN } from "@/lib/advice";
import { answer, type Answer } from "@/lib/answer";
import { remind } from "@/lib/calendar";
import { xpOver } from "@/lib/stats";
import { Back, Door, flagged, Fx, int, money, pct, Pitch, plural, pt, Run, Shirt, signed } from "./bits";
import { NewWeek } from "./import";
import { useApp } from "./state";

/** Two players, one choice. The first line is the one to go with. */
function Versus({ a, b, tags, value, fixtures, gain, small, children }: { small?: boolean; a: number; b: number; tags: [string, string]; value: (id: number) => number | null; fixtures: (team: number) => ReactNode; gain?: string; children?: ReactNode }) {
  const { player, open } = useApp(), row = (id: number, tag: string, on: boolean) => { const p = player(id)!; return <div className={on ? "vs-row on" : "vs-row"}><Shirt id={id} /><div className="who-text"><span className="vs-tag">{tag}</span><button type="button" className="link" onClick={() => open(id)}>{p.name}</button>{fixtures(p.team)}</div><b className="num">{pt(value(id))}</b></div>; };
  return <article className={small ? "vs small-vs" : "vs"}>{row(a, tags[0], true)}{row(b, tags[1], false)}<div className="vs-why">{gain && <b className="gain-chip">{gain}</b>}<p>{children}</p></div></article>;
}
export function Suggest() {
  const { s, m, now, go, time } = useApp(), minute = Math.floor(now / 60_000) * 60_000;
  const r = useMemo(() => { try { return answer(s, m, minute); } catch (e) { return { blocked: [e instanceof Error ? e.message : "The comparison failed."] }; } }, [s, m, minute]);
  if ("blocked" in r) return <section className="panel"><h1>No advice right now</h1><ul className="list">{r.blocked.map((x) => <li key={x}>{x}</li>)}</ul><div><button type="button" className="primary" onClick={() => go("team")}>Check my team</button></div></section>;
  return <><NewWeek />{m.picked && <Back to="today">My team</Back>}<div className="head"><div><h1>Gameweek {r.gw} suggestions</h1><p className="muted">Deadline {time(s.deadline)}</p></div></div><Short r={r} /><Share r={r} /><Transfer r={r} /><LineupAdvice r={r} />
    <nav className="doors" aria-label="Go further"><Door to="planner" title="See the next 5 gameweeks" sub="Your transfers and chips, week by week" /><Door to="record" title="Does this work?" sub="How the forecast did this season, wins and losses" /></nav></>;
}
/** Sends the answer to a chat, or copies it where the phone has no share sheet. */
function Share({ r }: { r: Answer }) {
  const { s, player } = useApp(), [note, setNote] = useState(""), name = (i: number) => player(i)!.name, { top, decision: d } = r.advice;
  const text = `My Gameweek ${r.gw} plan\nTransfer: ${r.act && top ? `${name(top.move.out)} to ${name(top.move.in)} (${signed(top.net)} expected points over ${plural(r.gws.length, "gameweek")})` : "save it"}${d.wait_for ? `, after ${d.wait_for}` : ""}\nCaptain: ${name(r.lineup.captain)}\nStarting: ${r.lineup.xi.map(name).join(", ")}\nFrom FPL Z`;
  const send = async () => { try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setNote("Copied"); } } catch (e) { if ((e as Error).name !== "AbortError") try { await navigator.clipboard.writeText(text); setNote("Copied"); } catch { setNote("Sharing is blocked in this browser"); } } };
  return <><div className="pair"><button type="button" onClick={() => void send()}>Share my plan</button>{s.deadline && <button type="button" onClick={() => remind(s)}>Remind me</button>}</div>{note && <p role="status" className="muted small">{note}.</p>}</>;
}
/** The whole answer in three lines. */
function Short({ r }: { r: Answer }) {
  const { s, m, player } = useApp(), { decision: d, top } = r.advice, name = (i: number) => player(i)!.name, xp = (i: number) => s.forecast.players[i]?.gws[r.gw]?.xp ?? 0, n = r.was ? lineupChanges(r.was, r.lineup, xp).length : 0, old = r.was ? r.was.xi.reduce((a, i) => a + xp(i), xp(r.was.captain)) : 0;
  return <section className="brief" aria-label="The short answer"><dl>
    <div><dt>Transfer</dt><dd><b className="verdict">{r.act && top ? `${name(top.move.out)} to ${name(top.move.in)}` : "Save it"}</b><span>{r.act && top ? (d.wait_for ? `Wait until ${d.wait_for}` : top.hit ? `Costs ${top.hit} points` : "Use a free transfer") : `${plural(Math.min(s.rules.maxFree, m.free + 1), "free transfer")} next week`}</span></dd></div>
    <div><dt>Captain</dt><dd><b>{name(r.lineup.captain)}</b><span>{pt(xp(r.lineup.captain))} expected, doubled</span></dd></div>
    <div><dt>Lineup</dt><dd><b>{r.was ? (n ? plural(n, "change") : "No change") : "Best eleven"}</b><span>{r.was && n ? `${signed(r.lineup.score - old)} expected points` : r.was ? "Your eleven is right" : `${pt(r.lineup.score)} expected points`}</span></dd></div></dl></section>;
}
function Transfer({ r }: { r: Answer }) {
  const { s, m, player, addLog, log } = useApp(), { decision: d, top, hold } = r.advice, [open, setOpen] = useState(false); if (!top || !hold) return null;
  const a = top.move.in, b = top.move.out, name = (i: number) => player(i)!.name, n = r.gws.length, sold = m.recent?.find((x) => x.out === a), sim = d.simulation!, saved = log.some((e) => e.gw === r.gw && e.headline === d.headline && e.forecastNet === d.net_gain);
  const save = () => addLog({ id: crypto.randomUUID(), savedAt: new Date().toISOString(), gw: r.gw, verdict: d.verdict, headline: d.headline, out: name(b), in: name(a), hit: d.incremental_hit ?? 0, forecastNet: d.net_gain, source: d.projection_version, hold: hold.lineups[r.gw], plan: top.lineup });
  return <section className="block"><h2>Transfer</h2>{!r.act && <p>Nothing beats your team clearly enough. This is the closest.</p>}
    <Versus a={a} b={b} tags={["Buy", "Sell"]} value={(i) => xpOver(s, i, n)} fixtures={(t) => <Run team={t} gws={r.gws} />} gain={signed(top.net)}>{top.hit ? `After the ${top.hit}-point cost. ` : ""}{`Better than keeping ${name(b)} in ${pct(sim.pBetter)} of simulations.`}{sold ? ` You sold ${name(a)} in Gameweek ${sold.gw}.` : ""}</Versus>
    <p className="muted small">Expected points over Gameweeks {r.gws[0]} to {r.gws[n - 1]}. {money(top.bank)} left in the bank. Expected points are the average score FPL Z forecasts.</p>
    <details className="more" onToggle={(e) => { if (e.currentTarget.open) setOpen(true); }}><summary>How sure is this?</summary>{open && <Workings r={r} />}</details>
    <details className="more"><summary>Compare another transfer</summary><Try r={r} /></details>
    <div><button type="button" onClick={save} disabled={saved}>{saved ? "Saved to your record" : "Save this decision"}</button></div></section>;
}
/** The same move over each horizon, then the sum and the limits. */
function Workings({ r }: { r: Answer }) {
  const { s, m, now } = useApp(), { decision: d, top, hold } = r.advice, minute = Math.floor(now / 60_000) * 60_000;
  const by = useMemo(() => [1, 3, 5].map((n) => ({ n, d: advise(s, m, "fplz", r.gws.slice(0, n), minute, top!.move).decision })), [s, m, r, top, minute]);
  return <div className="stack"><table className="plain"><thead><tr><th scope="col">Judged over</th><th scope="col">Gain</th><th scope="col">Chance it helps</th></tr></thead><tbody>{by.map((x) => <tr key={x.n}><th scope="row">Next {x.n}</th><td>{signed(x.d.net_gain!)}</td><td>{pct(x.d.simulation!.pBetter)}</td></tr>)}</tbody></table>
    <dl className="sum"><div><dt>Keep your team</dt><dd>{pt(hold!.points)}</dd></div><div><dt>Make the move</dt><dd>{pt(d.plan_points_before_hits)}</dd></div><div><dt>Change</dt><dd>{signed(top!.gross)}</dd></div><div><dt>Transfer cost</dt><dd>{top!.hit ? `−${top!.hit}.0` : "Free"}</dd></div><div className="total"><dt>Net gain</dt><dd>{signed(top!.net)}</dd></div></dl>
    <ul className="dots small">{[`Most of ${int(d.simulation!.sims)} simulations fell between ${signed(d.simulation!.low)} and ${signed(d.simulation!.high)} points.`, ...d.reasons, ...d.would_change, ...d.risks, ...d.missing_inputs].map((x) => <li key={x}>{x}</li>)}</ul></div>;
}
function Try({ r }: { r: Answer }) {
  const { s, m, now, player } = useApp(), [out, setOut] = useState(0), [inn, setIn] = useState(0), { gws } = r, n = gws.length, minute = Math.floor(now / 60_000) * 60_000, xp = (i: number) => xpOver(s, i, n) ?? 0;
  const list = useMemo(() => { const o = m.squad.find((x) => x.id === out), po = out ? player(out) : null; return o && po ? s.players.filter((p) => p.pos === po.pos && p.eligible && p.cost <= o.sell + m.bank && !m.squad.some((x) => x.id === p.id)).sort((a, b) => xp(b.id) - xp(a.id)).slice(0, 80) : []; }, [out, m, s]); // eslint-disable-line react-hooks/exhaustive-deps -- xp and player only read s
  const res = out && inn ? advise(s, m, "fplz", gws, minute, { out, in: inn }) : null;
  return <div className="stack"><div className="pair"><label>Sell<select value={out} onChange={(e) => { setOut(Number(e.target.value)); setIn(0); }}><option value={0}>Choose</option>{m.squad.map((o) => <option key={o.id} value={o.id}>{player(o.id)?.name}</option>)}</select></label><label>Buy<select value={inn} disabled={!out} onChange={(e) => setIn(Number(e.target.value))}><option value={0}>Choose</option>{list.map((p) => <option key={p.id} value={p.id}>{p.name} {money(p.cost)}, {pt(xp(p.id))}{flagged(p) ? " (flagged)" : ""}</option>)}</select></label></div>
    {res && (res.top ? <Versus a={inn} b={out} tags={["Buy", "Sell"]} value={xp} fixtures={(t) => <Run team={t} gws={r.gws} />} gain={signed(res.top.net)}>Better than keeping your team in {pct(res.decision.simulation!.pBetter)} of simulations.{res.decision.reasons.filter((x) => x.includes("undo")).map((x) => ` ${x}`)}</Versus> : <p className="note">That move breaks a squad rule, such as three players from one club.</p>)}</div>;
}
function LineupAdvice({ r }: { r: Answer }) {
  const { s, player } = useApp(), xp = (i: number) => s.forecast.players[i]?.gws[r.gw]?.xp ?? 0, l = r.lineup, pairs = r.was ? lineupChanges(r.was, l, xp) : [], name = (i: number) => player(i)!.name;
  const caps = [...l.xi].sort((a, b) => xp(b) - xp(a)).slice(0, 3), top = xp(caps[0]);
  const why = (a: number, b: number) => { const p = player(a)!, q = player(b)!, st = s.forecast.players[b]?.gws[r.gw]?.pStart ?? 1, end = p.epNext != null && q.epNext != null && p.epNext < q.epNext ? " FPL's own estimate disagrees." : ""; return (flagged(q) ? `${q.name}: ${q.news || "flagged by FPL"}.` : st < 0.75 ? `${q.name} has a ${pct(st)} chance of starting.` : `${p.name} has the better forecast.`) + end; };
  return <><section className="block"><h2>Lineup</h2>{!r.was ? <p>The strongest eleven from your squad.</p> : !pairs.length && <p>Keep the eleven you have.</p>}
    <div className="cards">{pairs.map((x) => <Versus small key={x.in} a={x.in} b={x.out} tags={["Start", "Bench"]} value={xp} fixtures={(t) => <Fx team={t} gw={r.gw} />} gain={signed(xp(x.in) - xp(x.out))}>{why(x.in, x.out)}</Versus>)}</div>
    {r.close.map((x) => <p key={x.out} className="muted small">{name(x.out)} or {name(x.in)} is a close call, so your pick stays.</p>)}</section>
    <section className="block"><h2>Captain</h2><ol className="caps">{caps.map((i, k) => <li key={i}><Shirt id={i} /><div className="who-text"><b>{name(i)}</b><Fx team={player(i)!.team} gw={r.gw} /></div><span className="meter" aria-hidden="true"><i style={{ transform: `scaleX(${xp(i) / top})` }} className={k ? undefined : "on"} /></span><b className="num">{pt(xp(i))}</b></li>)}</ol><p className="muted small">{top - xp(caps[1]) < MIN_GAIN ? `It is close. ${name(caps[0])} is just ahead` : `${name(caps[0])} is clearly ahead`}, before points are doubled. {name(l.vice)} is vice.</p></section>
    <section className="block"><h2>Your Gameweek {r.gw} team</h2><p className="muted small">Suggested{r.act ? ", with the transfer made" : ""}{pairs.length ? ". Changes are marked" : ""}.</p><Pitch l={l} gw={r.gw} added={[...pairs, ...r.first].map((x) => x.in)} label={`Suggested team for gameweek ${r.gw}`} /></section></>;
}
