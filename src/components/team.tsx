"use client";
import { useMemo, useState } from "react";
import { checkManager } from "@/lib/decision";
import { chipsLeft } from "@/lib/normalize";
import { CHIP_LABEL, POSITIONS, POS_NAME, type ChipName, type Pos } from "@/lib/types";
import type { EntryImport } from "@/server/fpl";
import { Name, money, plural } from "./bits";
import { useApp } from "./state";
const fold = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function Team() {
  const { s, m, setM, player, club, mode, go, clearAll, saveFailed } = useApp();
  const [entry, setEntry] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string[]>([]), [err, setErr] = useState(""), [find, setFind] = useState(""), [sure, setSure] = useState(false);
  const problems = useMemo(() => checkManager(m, new Map(s.players.map((p) => [p.id, p])), s.rules), [m, s]);
  const edit = (f: Partial<typeof m>) => setM((x) => ({ ...x, ...f, confirmed: false }));
  const full = (pos: Pos) => m.squad.filter((o) => player(o.id)?.pos === pos).length >= s.rules.squad[pos].select;
  const hits = find.trim().length > 1 ? s.players.filter((p) => fold(`${p.name} ${club(p.team).name} ${club(p.team).short}`).includes(fold(find.trim())) && !m.squad.some((o) => o.id === p.id)).slice(0, 8) : [];
  const windows = s.nextGw ? chipsLeft(s.chips, [], s.nextGw) : [];
  const load = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setMsg([]); if (!/^[1-9]\d{0,9}$/.test(entry.trim())) return setErr("Enter the number from your FPL Points page address."); setBusy(true);
    try { const r = await fetch(`/api/entry/${entry.trim()}`), j = await r.json(); if (!r.ok) throw new Error(r.status === 404 ? "No public team has that ID." : j.error); const x = j as EntryImport;
      setM((o) => ({ ...o, squad: x.squad.map(({ id, sell }) => ({ id, sell })), bank: x.bank ?? 0, free: x.free ?? 1, made: 0, chips: (x.chips as ChipName[] | null) ?? windows, confirmed: false, origin: `Public picks from GW${x.gw}` })); setMsg([...x.notes, ...(x.bank == null ? ["The bank was not published. Enter it."] : []), ...(x.free == null ? ["Free transfers could not be worked out. Enter them."] : ["Free transfers are an estimate from your public history."])]);
    } catch (x) { setErr(x instanceof Error ? x.message : "The import failed."); } finally { setBusy(false); }
  };
  return <><h1>My team</h1>
    {saveFailed && <p className="note warn">This browser is blocking storage, so your team will be lost when you close the page.</p>}
    <div className="two even"><section className="panel"><h2>Import public picks</h2>{mode === "demo" ? <p>The demo uses an invented squad. Switch to live data to import yours.</p> : <><p>Use your FPL team ID, the number in the address of your Points page. FPL Z never asks for your password.</p><form className="row end" onSubmit={load}><label>FPL team ID<input inputMode="numeric" value={entry} onChange={(e) => setEntry(e.target.value)} aria-describedby="entry-err" /></label><button className="primary" disabled={busy}>{busy ? "Loading" : "Import"}</button></form></>}<div id="entry-err" aria-live="polite">{err && <p className="note err">{err}</p>}{msg.length > 0 && <ul className="note warn list">{msg.map((x) => <li key={x}>{x}</li>)}</ul>}</div></section>
      <section className="panel"><h2>Or add players</h2><label>Search by player or club<input type="search" value={find} onChange={(e) => setFind(e.target.value)} /></label>{find.trim().length > 1 && !hits.length && <p className="muted">No player matches.</p>}<ul className="list">{hits.map((p) => <li key={p.id} className="row between"><Name id={p.id} /><span className="row num">{money(p.cost)}<button type="button" disabled={full(p.pos)} onClick={() => { edit({ squad: [...m.squad, { id: p.id, sell: p.cost }], origin: m.origin || "Added by hand", chips: m.chips.length || m.squad.length ? m.chips : windows }); setFind(""); }}>{full(p.pos) ? `${POS_NAME[p.pos]} full` : "Add"}</button></span></li>)}</ul></section></div>
    <section className="panel"><div className="row between"><h2>{m.squad.length} of 15 players</h2><span className="muted">{m.origin}</span></div>
      {!m.squad.length && <p className="muted">Your squad is empty. Import your public picks or add players above.</p>}
      {POSITIONS.map((pos) => { const l = m.squad.filter((o) => player(o.id)?.pos === pos); return l.length ? <div key={pos} className="stack"><h3>{{ 1: "Goalkeepers", 2: "Defenders", 3: "Midfielders", 4: "Forwards" }[pos]}</h3><ul className="list">{l.map((o) => { const p = player(o.id)!; return <li key={o.id} className="row between"><Name id={o.id} /><span className="row"><span className="muted small">Now {money(p.cost)}</span><label className="row" style={{ gap: "0.375rem" }}>Sells for £<input className="short" type="number" step="0.1" min="0.1" max={p.cost / 10} defaultValue={(o.sell / 10).toFixed(1)} key={`${o.id}-${m.origin}`} onChange={(e) => edit({ squad: m.squad.map((q) => (q.id === o.id ? { ...q, sell: Math.round(Number(e.target.value) * 10) } : q)) })} aria-label={`Selling price of ${p.name} in millions`} /></label><label className="check"><input type="checkbox" checked={m.locks.includes(o.id)} onChange={(e) => setM((x) => ({ ...x, locks: e.target.checked ? [...x.locks, o.id] : x.locks.filter((i) => i !== o.id) }))} />Keep</label><button type="button" className="quiet" aria-label={`Remove ${p.name}`} onClick={() => edit({ squad: m.squad.filter((q) => q.id !== o.id), locks: m.locks.filter((i) => i !== o.id) })}>Remove</button></span></li>; })}</ul></div> : null; })}
      {m.squad.some((o) => !player(o.id)) && <button type="button" onClick={() => edit({ squad: m.squad.filter((o) => player(o.id)) })}>Remove players FPL no longer lists</button>}
    </section>
    {m.squad.length > 0 && <section className="panel"><h2>Confirm before you compare</h2><div className="row end">
      <label>Bank (£m)<input key={`b-${m.origin}`} className="short" type="number" step="0.1" min="0" defaultValue={(m.bank / 10).toFixed(1)} onChange={(e) => edit({ bank: Math.round(Number(e.target.value) * 10) })} /></label>
      <label>Free transfers left<input key={`f-${m.origin}`} className="short" type="number" min="0" max={s.rules.maxFree} step="1" defaultValue={m.free} onChange={(e) => edit({ free: Number(e.target.value) })} /></label>
      <label>Made this gameweek<input key={`d-${m.origin}`} className="short" type="number" min="0" step="1" defaultValue={m.made} onChange={(e) => edit({ made: Number(e.target.value) })} /></label></div>
      <fieldset className="row" style={{ border: 0, padding: 0, margin: 0 }}><legend className="small" style={{ fontWeight: 600, padding: 0 }}>Chips you still have for this half of the season</legend>{(Object.keys(CHIP_LABEL) as ChipName[]).map((c) => <label key={c} className="check"><input type="checkbox" disabled={!windows.includes(c)} checked={m.chips.includes(c)} onChange={(e) => setM((x) => ({ ...x, chips: e.target.checked ? [...x.chips, c] : x.chips.filter((y) => y !== c) }))} />{CHIP_LABEL[c]}</label>)}</fieldset>
      {problems.length > 0 && <ul className="note warn list" aria-live="polite">{problems.map((x) => <li key={x}>{x}</li>)}</ul>}
      <div className="row"><button type="button" className="primary" disabled={problems.length > 0} onClick={() => { setM((x) => ({ ...x, confirmed: true })); go("today"); }}>{m.confirmed ? "Confirmed, see the advice" : "Confirm and compare"}</button><span className="muted">{plural(m.locks.length, "player")} kept out of transfers</span></div></section>}
    <section className="panel"><h2>Your data</h2><p>Your squad, watchlist and saved decisions stay in this browser. Imports send only your team ID, and it is not saved.</p><div className="row">{sure ? <><button type="button" onClick={() => setSure(false)}>Keep my data</button><button type="button" className="bad" onClick={() => { clearAll(); setSure(false); setMsg([]); }}>Delete everything</button></> : <button type="button" onClick={() => setSure(true)}>Clear my data</button>}</div></section></>;
}
