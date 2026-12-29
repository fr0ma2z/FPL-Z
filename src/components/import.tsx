"use client";
import { useEffect, useRef, useState } from "react";
import { parseEntry, popularSquad, readPicks } from "@/lib/entry";
import { PREVIEW } from "@/lib/save";
import { chipsLeft } from "@/lib/normalize";
import type { Manager, Picked } from "@/lib/decision";
import type { ChipName, Snapshot } from "@/lib/types";
import type { EntryImport } from "@/server/fpl";
import { Shirt } from "./bits";
import { useApp } from "./state";
const imported = (x: EntryImport, entry: number, s: Snapshot) => (o: Manager): Manager => ({ ...o, squad: x.squad.map(({ id, sell }) => ({ id, sell })), bank: x.bank ?? 0, free: x.free ?? 1, made: 0, chips: (x.chips as ChipName[] | null) ?? (s.nextGw ? chipsLeft(s.chips, [], s.nextGw) : []), confirmed: false, locks: o.locks.filter((i) => x.squad.some((q) => q.id === i)), origin: `Public picks from GW${x.gw}${x.freeHitSkipped ? ", before your Free Hit" : ""}`, entry, gw: x.gw, recent: x.recent ?? [], picked: x.picked ?? undefined });
export function useImport() {
  const { s, setM, go } = useApp(), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const load = async (text: string) => {
    const e = parseEntry(text); if ("error" in e) return setErr(e.error); setErr(""); setBusy(true);
    try { const r = await fetch(`/api/entry/${e.id}`), j = await r.json(); if (!r.ok) throw new Error(r.status === 404 ? "FPL has no public team with that number, or it has no picks yet." : j.error); setM(imported(j as EntryImport, e.id, s)); go("today");
    } catch (x) { setErr(x instanceof TypeError ? "The FPL Z server cannot be reached." : x instanceof Error ? x.message : "The import failed."); } finally { setBusy(false); }
  };
  return { load, busy, err };
}
/** The test page cannot reach FPL, so the person opens their public picks and pastes the text. Pasting is enough: nothing else to press. */
function PasteImport() {
  const { s, setM, go } = useApp(), [v, setV] = useState(""), [id, setId] = useState<number | null>(null), [err, setErr] = useState(""), [gw, setGw] = useState(s.currentGw ?? 1), step = useRef<HTMLDivElement>(null);
  useEffect(() => { if (id) step.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [id]);
  const put = (squad: { id: number; sell: number }[], bank: number, chips: string[], origin: string, entry?: number, picked?: Picked) => { setM((o) => ({ ...o, squad: squad.map((x) => ({ id: x.id, sell: x.sell })), bank, free: 1, made: 0, chips: chips as ChipName[], confirmed: false, locks: [], origin, entry, gw, recent: [], picked })); go("today"); };
  const picks = (t: string) => { if (!t.trim()) return; const r = readPicks(t, gw, s); if ("error" in r) { setErr(r.error); if (r.freeHit && gw > 1) setGw(gw - 1); } else put(r.squad, r.bank ?? 0, r.chips, `Public picks from GW${gw}`, id ?? undefined, r.picked ?? undefined); };
  const link = async (t: string) => { if (t.trim().startsWith("{")) return picks(t); const r = parseEntry(t); if ("error" in r) { setId(null); setErr(r.error); } else { setErr(""); try { const x = await fetch(`/api/entry/${r.id}`); if (x.ok) { setM(imported((await x.json()) as EntryImport, r.id, s)); return go("today"); } } catch { /* not saved here, so ask for the picks */ } setId(r.id); } };
  const sample = () => { const q = popularSquad(s); put(q, 1000 - q.reduce((a, x) => a + x.sell, 0), s.nextGw ? chipsLeft(s.chips, [], s.nextGw) : [], "Sample team of the most-owned players"); };
  return <div className="stack"><form className="row end" noValidate onSubmit={(e) => { e.preventDefault(); void link(v); }}><label style={{ flex: "1 1 260px" }}>FPL team link or number<input value={v} onChange={(e) => setV(e.target.value)} placeholder="fantasy.premierleague.com/entry/…" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="go" /></label><button className={id ? undefined : "primary"}>{id ? "Change" : "Load my team"}</button></form>
    <div aria-live="polite">{err && <p className="note err">{err}</p>}</div>
    {id && <div className="onestep" ref={step}><h2>One more step for team {id}</h2><p>This test copy cannot contact FPL, so copy your picks across once.</p>
      <a className="button primary" href={`https://fantasy.premierleague.com/api/entry/${id}/event/${gw}/picks/`} target="_blank" rel="noopener noreferrer">1. Open my Gameweek {gw} picks</a><p className="small">A page of plain code opens. That is right. Select all of it, copy it and come back here.</p>
      <label>2. Paste it here<textarea rows={3} value="" placeholder="Your squad appears as soon as you paste" onChange={(e) => picks(e.target.value)} spellCheck={false} autoCapitalize="none" /></label></div>}
    {!id && <div><button type="button" onClick={sample}>Try it with a sample team</button></div>}</div>;
}
export const ImportForm = ({ label }: { label: string }) => (PREVIEW ? <PasteImport /> : <LinkImport label={label} />);
function LinkImport({ label }: { label: string }) {
  const { load, busy, err } = useImport(), [v, setV] = useState("");
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); void load(v); }} noValidate><div className="row end"><label style={{ flex: "1 1 260px" }}>FPL team link or number<input value={v} onChange={(e) => setV(e.target.value)} placeholder="fantasy.premierleague.com/entry/…" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="import-err" aria-invalid={err ? true : undefined} /></label><button className="primary" disabled={busy}>{busy ? "Loading your team" : label}</button></div><div id="import-err" aria-live="polite">{err && <p className="note err">{err}</p>}</div></form>;
}
export function Welcome() {
  const { go, s } = useApp();
  return <section className="hero welcome"><div className="hero-main"><div><h1>Paste your FPL link to see your team</h1><p>FPL Z loads your 15 players and suggests what to do before the Gameweek {s.nextGw} deadline.</p><ImportForm label="Load my team" />
    <details open><summary>Where do I find my link?</summary><ol className="steps"><li>Open fantasy.premierleague.com in your browser and sign in. The FPL app does not show the link.</li><li>Tap <b>Points</b>. Pick Team will not work, because its address has no team number.</li><li>Copy the address of that page. It contains <b>/entry/</b> and a number.</li><li>Paste it above.</li></ol></details>
    <p className="muted small">FPL Z reads public picks only. It never asks for your FPL password. Your team number is saved only in this browser.</p>
    <div className="row"><button type="button" onClick={() => go("team")}>Build my squad by hand</button><button type="button" onClick={() => go("market")}>Just browse players</button></div></div></div><div className="pitch ghost" aria-hidden="true">{[1, 3, 5, 2].map((n) => <div className="line" key={n}>{Array.from({ length: n }, (_, i) => <span className="pick" key={i}><Shirt /></span>)}</div>)}<div className="line bench">{[1, 2, 3, 4].map((i) => <span className="pick" key={i}><Shirt /></span>)}</div></div></section>;
}
/** Teams saved before transfers were read get their history once, without the person importing again. */
export function useHistory() {
  const { s, m, setM } = useApp(), need = m.entry != null && (!m.picked || (PREVIEW && (s.currentGw ?? 0) > (m.gw ?? 0)));
  useEffect(() => {
    if (!need) return; let on = true; const id = m.entry!;
    void fetch(`/api/entry/${id}`).then(async (r) => { if (!r.ok || !on) return; const x = (await r.json()) as EntryImport; setM((o) => (o.confirmed ? { ...o, recent: x.recent ?? [], picked: x.picked ?? undefined } : imported(x, id, s)(o))); }).catch(() => { /* the saved squad still works */ });
    return () => { on = false; };
  }, [need]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once per saved team
}
export function NewWeek() {
  useHistory(); const { s, m } = useApp(), { load, busy, err } = useImport(); if (PREVIEW || !m.entry || !m.gw || !s.currentGw || s.currentGw <= m.gw) return null;
  return <div className="note row between"><span>{err || `Your Gameweek ${s.currentGw} picks are public now. This squad is from Gameweek ${m.gw}.`}</span><button type="button" disabled={busy} onClick={() => void load(String(m.entry))}>{busy ? "Loading" : "Reload my team"}</button></div>;
}
