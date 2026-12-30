"use client";
import { useMemo } from "react";
import { ahead, Door, flagged, int, money, pct, plural, pt, Run, Shirt, signed, Table } from "./bits";
import { nav } from "./nav";
import { Icon, Sheet, Title } from "./shell";
import { useApp } from "./state";
import { at, useAnswer, useWork } from "./work";

/** The sum behind the transfer, how often it wins, and a place to try another one. */
export function Why() {
  const { s, m, player, setTrial } = useApp(), a = useAnswer(), r = a.state === "ready" ? a.r : null, top = r?.advice.top ?? null, d = r?.advice.decision, over = useWork("over", top ? { m, now: at(s), move: top.move } : null);
  if (!r || !top || !d?.simulation) return <Sheet cap={<Title>How sure is this?</Title>}><p>{a.state === "busy" ? "Working it out." : "There is no transfer to explain right now."}</p></Sheet>;
  const sim = d.simulation, name = (i: number) => player(i).name;
  return <Sheet tall cap={<><div className="who"><Shirt id={top.move.out} off /><Icon name="arrow" /><Shirt id={top.move.in} /></div><Title>How sure is this?</Title><p className="two">Ahead in {Math.round(sim.pBetter * 100)} of 100 simulations</p></>}>
    <Table fit label="The same swap over 1, 3 and 5 gameweeks" head={<><th scope="col">Over the next</th><th scope="col">Points</th><th scope="col">Chance it helps</th></>}>{(over?.data ?? [1, 3, 5].map((weeks) => ({ weeks, gain: null, better: null }))).filter((x) => x.weeks <= r.gws.length).map((x) => <tr key={x.weeks}><th scope="row">{plural(x.weeks, "gameweek")}</th>{over ? <><td>{x.gain == null ? "–" : signed(x.gain)}</td><td>{x.better == null ? "–" : pct(x.better)}</td></> : [0, 1].map((k) => <td key={k}><span className="bone" aria-hidden="true" /><span className="sr">Working it out</span></td>)}</tr>)}</Table>
    <h2>Over {ahead(r.gws.length)}</h2><dl className="pairs"><div><dt>Keep {name(top.move.out)}</dt><dd>{pt(d.hold_points)}</dd></div><div><dt>Buy {name(top.move.in)}</dt><dd>{pt(d.plan_points_before_hits)}</dd></div><div><dt>Transfer cost</dt><dd>{top.hit ? `−${top.hit}.0` : "Free"}</dd></div><div className="total"><dt>Difference</dt><dd>{signed(top.net)}</dd></div></dl>
    <h2>Good to know</h2><ul className="dots">{[`Most of ${int(sim.sims)} simulations ended between ${signed(sim.low, 0)} and ${signed(sim.high, 0)} points.`, `${money(top.bank)} would be left in the bank.`, ...d.reasons, ...d.would_change, ...d.risks, ...d.missing_inputs].map((x) => <li key={x}>{x}</li>)}</ul>
    <Door last title="Try another swap" sub="Any two players, judged the same way" onClick={() => { setTrial({ out: top.move.out, in: 0 }); nav({ sheet: "swap" }); }} /></Sheet>;
}
/** Any legal swap, judged the same way as the app's own. */
export function SwapSheet() {
  const { s, m, player, club, xp, trial, setTrial } = useApp(), a = useAnswer(), top = a.state === "ready" ? a.r.advice.top?.move : null, { out, in: inn } = trial.out || !top ? trial : top, gws = s.forecast.gws, sum = (i: number) => gws.reduce((a, g) => a + xp(i, g), 0), res = useWork("try", out && inn ? { m, now: at(s), move: { out, in: inn } } : null);
  const can = useMemo(() => { const o = m.squad.find((x) => x.id === out), others = m.squad.filter((x) => x.id !== out).map((x) => player(x.id).team); return o ? s.players.filter((p) => p.pos === player(out).pos && p.eligible && !m.squad.some((x) => x.id === p.id) && ((p.cost <= o.sell + m.bank && others.filter((t) => t === p.team).length < s.rules.clubLimit) || p.id === inn)).sort((a, b) => sum(b.id) - sum(a.id)).slice(0, 80) : []; }, [out, m, s]); // eslint-disable-line react-hooks/exhaustive-deps -- sum and player only read s
  const t = res?.data?.top, sim = res?.data?.decision.simulation, extra = inn && !can.some((p) => p.id === inn) ? player(inn) : null, item = (p: ReturnType<typeof player>) => <option key={p.id} value={p.id}>{p.name}, {money(p.cost)}{flagged(p) ? ", flagged" : ""}</option>;
  return <Sheet tall cap={<>{out > 0 && <div className="who"><Shirt id={out} off /><Icon name="arrow" />{inn > 0 && <Shirt id={inn} />}</div>}<Title>{t ? `${signed(t.net)} points` : "Try a swap"}</Title><p className="two">{sim ? `Ahead in ${Math.round(sim.pBetter * 100)} of 100 simulations` : `Points expected over ${ahead(gws.length)}`}</p></>}>
    <div className="form"><label>Sell<select className="box" value={out} onChange={(e) => setTrial({ out: Number(e.target.value), in: 0 })}><option value={0}>Choose</option>{m.squad.map((o) => <option key={o.id} value={o.id}>{player(o.id).name}</option>)}</select></label><label>Buy<select className="box" value={inn} disabled={!out} onChange={(e) => setTrial({ out, in: Number(e.target.value) })}><option value={0}>Choose</option>{extra && item(extra)}{can.map(item)}</select></label></div>
    {out > 0 && !inn && <><h2>Best you can afford</h2>{can.length ? <ul>{can.slice(0, 10).map((p) => <li key={p.id}><button type="button" className="li tall" onClick={() => setTrial({ out, in: p.id })}><Shirt id={p.id} /><span className="grow"><b>{p.name}</b><span className="two">{club(p.team).name}, {money(p.cost)}</span></span><b className="num">{sum(p.id).toFixed(1)}</b></button></li>)}</ul> : <p className="two">Nobody fits the money you have.</p>}</>}
    {out > 0 && inn > 0 && (!res ? <p className="two" role="status">Working it out.</p> : t && sim ? <><div><Run id={inn} gws={gws} /><Run id={out} gws={gws} /></div><dl className="pairs"><div><dt>Transfer cost</dt><dd>{t.hit ? `−${t.hit} points` : "Free"}</dd></div><div><dt>Left in the bank</dt><dd>{money(t.bank)}</dd></div></dl><ul className="dots">{res.data!.decision.reasons.map((x) => <li key={x}>{x}</li>)}</ul></> : <p className="note">{res.error ?? "That swap breaks a squad rule, such as three players from one club."}</p>)}</Sheet>;
}
