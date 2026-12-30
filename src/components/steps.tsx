"use client";
import { useEffect, useState, type ReactNode } from "react";
import { MIN_GAIN } from "@/lib/advice";
import { carryOut, settled, swaps, undo, untouched, worth, type Answer } from "@/lib/answer";
import { remind } from "@/lib/calendar";
import { ahead, Bones, Door, flagged, Fx, list, pct, plural, pt, Run, Shirt, signed, Squad, word } from "./bits";
import { nav } from "./nav";
import { Act, Icon, Title, useDialog } from "./shell";
import { useApp } from "./state";
import { at as asOf, useAnswer, useWork } from "./work";

const FPL = "https://fantasy.premierleague.com/transfers";
interface Step { art?: ReactNode; many?: boolean; disc: ReactNode; title: ReactNode; long?: boolean; body: ReactNode; name: string }
/** A transfer added by hand while the steps are open starts them again from the new squad. */
export function Steps() { const { m } = useApp(); return <Walk key={(m.recent ?? []).filter((x) => x.was).length} />; }
/** The answer, one decision to a screen: the transfer, the captain, the lineup, then the finished team to copy into FPL. */
function Walk() {
  const { s, m, refresh, busy } = useApp(), { shut, ref, props } = useDialog(), a = useAnswer(), [r, keep] = useState<Answer | null>(null), [k, setK] = useState(0);
  useWork("over", r?.advice.top ? { m, now: asOf(s), move: r.advice.top.move } : null); // ready by the time someone asks how sure it is
  // The answer stays as it was when the steps were opened. New data in the background must not change it half way.
  if (!r && a.state === "ready") keep(a.r);
  useEffect(() => { if (k) ref.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true }); }, [k, ref]);
  const steps = useSteps(r), last = steps.length, step = steps[k], [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  const swipe = (x: number, y: number) => { if (!from || !r) return; const dx = x - from.x; setFrom(null); if (Math.abs(dx) < 60 || Math.abs(dx) < 1.5 * Math.abs(y - from.y)) return; setK((i) => Math.min(last, Math.max(0, i + (dx < 0 ? 1 : -1)))); };
  const bar = <><div className="prog" role="img" aria-label={`Step ${k + 1} of ${last + 1}`} style={last ? undefined : { visibility: "hidden" }}>{Array.from({ length: last + 1 }, (_, i) => <i key={i} className={i <= k ? "on" : ""} />)}</div><nav aria-label="Steps">{k ? <button type="button" aria-label="Back" onClick={() => setK(k - 1)}><Icon name="back" /></button> : <span />}<button type="button" aria-label="Close" onClick={shut}><Icon name="x" /></button></nav></>;
  return <dialog ref={ref} className="steps" aria-labelledby="sheet-title" {...props} onClick={undefined} onPointerDown={(e) => setFrom({ x: e.clientX, y: e.clientY })} onPointerUp={(e) => swipe(e.clientX, e.clientY)} onPointerCancel={() => setFrom(null)}>
    {!r ? <><div className="show dark">{bar}<div className="title"><Title>{a.state === "busy" ? "Working it out" : "No advice right now"}</Title><p className="two">Gameweek {s.nextGw}</p></div></div>{a.state === "busy" ? <div className="say list"><Bones label="Comparing every transfer you can make" /></div> : <div className="say list"><ul className="dots">{(a.state === "blocked" ? a.why : ["Load your team first."]).map((x) => <li key={x}>{x}</li>)}</ul></div>}<div className="foot">{a.state === "busy" ? <Act mid disabled>One moment</Act> : <Act mid onClick={refresh} disabled={busy}>{busy ? "Refreshing" : "Refresh"}</Act>}</div></>
      : step ? <><div className="show dark">{bar}<div className={step.many ? "art many" : "art"} key={k}>{step.art}</div><span className="disc num" key={`d${k}`}>{step.disc}</span></div><div className="say" key={`s${k}`}><h1 id="sheet-title" tabIndex={-1} className={step.long ? "long" : undefined}>{step.title}</h1>{step.body}</div><div className="foot"><Act mid onClick={() => setK(k + 1)}>{steps[k + 1] ? `Next: ${steps[k + 1].name}` : "See your team"}</Act></div></>
        : <Finish r={r} bar={bar} shut={shut} />}</dialog>;
}
function useSteps(r: Answer | null): Step[] {
  const { s, m, player, xp } = useApp(); if (!r) return [];
  const name = (i: number) => player(i).name, { top, decision: d } = r.advice, n = r.gws.length, l = r.lineup, out: Step[] = [], sure = d.simulation && <Door last title="How sure is this?" sub={`Ahead in ${pct(d.simulation.pBetter).replace("%", "")} of 100 simulations`} onClick={() => nav({ sheet: "why" })} />;
  if (r.act && top) {
    const { out: a, in: b } = top.move, sold = m.recent?.find((x) => x.out === b);
    out.push({ name: "transfer", art: <><Shirt id={a} off /><Icon name="arrow" /><Shirt id={b} /></>, disc: <>{signed(top.net, 0)}<small>points</small></>, long: Math.max(name(a).length, name(b).length) > 12, title: <><span>Sell {name(a)},</span><span>buy {name(b)}</span></>,
      body: <><p className="two">Over {ahead(n)}{top.hit ? `, after the ${top.hit}-point cost` : ""}.{d.wait_for ? ` Wait until ${d.wait_for}.` : ""}{sold ? ` You sold ${name(b)} in Gameweek ${sold.gw}.` : ""}</p><div><Run id={b} gws={r.gws} /><Run id={a} gws={r.gws} />{sure}</div></> });
  } else if (!r.done) {
    const next = Math.min(s.rules.maxFree, m.free + 1);
    out.push({ name: "transfer", art: top ? <><Shirt id={top.move.out} /><Icon name="same" /><Shirt id={top.move.in} /></> : <Shirt id={l.captain} />, disc: <>{next}<small>free next</small></>, title: m.free ? "Save your transfer" : "Make no transfer",
      body: <><p className="two">{m.free ? "No swap beats your team clearly enough." : `Another transfer costs ${s.rules.hit} points, and none is worth it.`} You will have {plural(next, "free transfer")} next week{next === s.rules.maxFree && m.free === next ? ", the most FPL allows" : ""}.</p>{top && <div><p className="two small">The closest swap</p><Run id={top.move.in} gws={r.gws} /><Run id={top.move.out} gws={r.gws} />{sure}</div>}</> });
  }
  const caps = [l.captain, ...[...l.xi].filter((i) => i !== l.captain).sort((a, b) => xp(b, r.gw) - xp(a, r.gw)).slice(0, 2)], best = Math.max(0.1, ...caps.map((i) => xp(i, r.gw))), gap = xp(caps[0], r.gw) - xp(caps[1], r.gw), same = r.was?.captain === l.captain;
  if (!(r.done && same)) out.push({ name: "captain", art: <Shirt id={l.captain} />, disc: "C", title: `Captain ${name(l.captain)}`, long: name(l.captain).length > 14,
    body: <><p className="two">{gap < MIN_GAIN ? `It is close. ${name(l.captain)} is just ahead of ${name(caps[1])}.` : "The most points expected in your team."}{r.was && (same ? " Already your captain." : ` Change it from ${name(r.was.captain)}.`)}</p><ul>{caps.map((i, j) => <li key={i}><button type="button" className="li tall" onClick={() => nav({ player: i })}><b className="cut" style={{ flex: 1 }}>{name(i)}</b><span className={j ? "meter" : "meter on"} aria-hidden="true"><i style={{ transform: `scaleX(${xp(i, r.gw) / best})` }} /></span><b className="num">{pt(xp(i, r.gw))}</b></button></li>)}</ul><p className="two small">Points expected in Gameweek {r.gw}, before they are doubled. {name(l.vice)} is vice-captain.</p></> });
  const pairs = swaps(r, (i) => xp(i, r.gw)), why = (i: number, j: number) => { const q = player(j), st = s.forecast.players[j]?.gws[r.gw]?.pStart ?? 1; return `for ${q.name}, ${flagged(q) ? "who is flagged" : st < 0.7 ? `${pct(st)} to start` : `${signed(xp(i, r.gw) - xp(j, r.gw))} points`}`; };
  if (pairs.length) out.push({ name: "lineup", art: pairs.slice(0, 4).map((x) => <Shirt key={x.in} id={x.in} />), many: true, disc: <>{pairs.length}<small>{pairs.length === 1 ? "change" : "changes"}</small></>, title: pairs.length === 1 ? `Start ${name(pairs[0].in)}` : `Start these ${word(pairs.length)}`, long: pairs.length === 1 && name(pairs[0].in).length > 14,
    body: <><ul>{pairs.map((x) => <li key={x.in}><button type="button" className="li tall" onClick={() => nav({ player: x.in })}><Shirt id={x.in} /><span className="grow"><b>{name(x.in)}</b><span className="two">{why(x.in, x.out)}</span></span><span className="end"><Fx team={player(x.in).team} gw={r.gw} /></span></button></li>)}</ul>{r.close.length > 0 && <p className="two small">{list(r.close.map((x) => `${name(x.out)} or ${name(x.in)}`))} is too close to call, so your pick stays.</p>}</> });
  return out;
}
/** The finished team. FPL does not let other apps change a team, so the person copies it and says when it is done. */
function Finish({ r, bar, shut }: { r: Answer; bar: ReactNode; shut: () => void }) {
  const { s, m, player, xp, time, setM, setLog } = useApp(), [went, setWent] = useState(false), [note, setNote] = useState(""), at = (i: number) => xp(i, r.gw), pairs = swaps(r, at), fresh = [...pairs, ...r.first].map((x) => x.in), cap = !!r.was && r.was.captain !== r.lineup.captain, n = r.first.length + pairs.length + Number(cap), name = (i: number) => player(i).name;
  const mine = m.set?.gw === r.gw && [...m.set.lineup.xi].sort().join() === [...r.lineup.xi].sort().join() && m.set.lineup.captain === r.lineup.captain, ready = mine || settled(r);
  const commit = () => {
    const id = crypto.randomUUID(), savedAt = new Date().toISOString(), old = untouched(r) ?? r.advice.hold!.lineups[r.gw], t = r.first[0], hit = t ? r.advice.top!.hit : 0;
    setLog((l) => [...l.filter((e) => e.id !== m.set?.log), { id, savedAt, gw: r.gw, verdict: "team", headline: [t ? `${name(t.out)} to ${name(t.in)}` : "", pairs.length ? plural(pairs.length, "lineup change") : "", cap ? `captain ${name(r.lineup.captain)}` : ""].filter(Boolean).join(", ") || "No change", out: t ? name(t.out) : null, in: t ? name(t.in) : null, hit, forecastNet: worth(r.lineup, at) - worth(old, at) - hit, source: s.forecast.version, hold: old, plan: r.lineup }]);
    setM((x) => carryOut(x, r, s, savedAt, id));
  };
  const back = () => { setLog((l) => l.filter((e) => e.id !== m.set?.log)); setM(undo); setWent(false); shut(); };
  const text = [`My Gameweek ${r.gw} team`, r.first.length ? `Transfer: ${r.first.map((x) => `${name(x.out)} to ${name(x.in)}`).join(", ")}` : "No transfer", `Captain: ${name(r.lineup.captain)}`, `Starting: ${r.lineup.xi.map(name).join(", ")}`, "From FPL Z"].join("\n");
  const share = async () => { try { if (navigator.share) return void (await navigator.share({ text })); } catch (e) { if ((e as Error).name === "AbortError") return; } try { await navigator.clipboard.writeText(text); setNote("Copied"); } catch { setNote("Sharing is blocked in this browser"); } };
  return <><div className="show dark">{bar}<div className="title"><Title>{ready ? "Your team is ready" : "Your new team"}</Title><p className="two">Gameweek {r.gw}, by {time(s.deadline, "day")}</p></div><span className="disc num" key={String(ready)}>{ready ? <Icon name="ok" /> : <>{n}<small>{n === 1 ? "change" : "changes"}</small></>}</span></div>
    <div className="say list"><p className="two small" style={{ paddingBottom: 6 }}>{fresh.length ? (mine ? "Changed players are in blue" : "Changes are in blue") : mine ? "FPL should show this team" : "No changes needed"}</p><div><Squad l={r.lineup} fresh={fresh} end={(id) => <Fx team={player(id).team} gw={r.gw} />} /></div><div style={{ marginTop: 14 }}><Door title="Share this team" sub={note || undefined} onClick={() => void share()} />{s.deadline && <Door title="Remind me two hours before the deadline" onClick={() => remind(s)} last />}</div></div>
    <div className="foot">{ready ? <><Act mid onClick={shut}>Done</Act>{mine && <button type="button" className="quiet" onClick={back}>I did not make these changes</button>}</> : went ? <><Act mid onClick={commit}>I made these changes</Act><a className="quiet" href={FPL} target="_blank" rel="noopener noreferrer" style={{ lineHeight: "44px" }}>Open FPL again</a></> : <><Act mid to={FPL} sub="Copy this team there, then come back" onClick={() => setTimeout(() => setWent(true), 400)}>Open FPL</Act><button type="button" className="quiet" onClick={commit}>I already made these changes</button></>}</div></>;
}
