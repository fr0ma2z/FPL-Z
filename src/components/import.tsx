"use client";
import { useState } from "react";
import { parseEntry, popularSquad, readPicks } from "@/lib/entry";
import { PREVIEW } from "@/lib/save";
import { chipsLeft } from "@/lib/normalize";
import type { ChipName } from "@/lib/types";
import type { EntryImport } from "@/server/fpl";
import { Shirt } from "./bits";
import { useApp } from "./state";
export function useImport() {
  const { s, setM, go } = useApp(), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const load = async (text: string) => {
    const e = parseEntry(text); if ("error" in e) return setErr(e.error); setErr(""); setBusy(true);
    try { const r = await fetch(`/api/entry/${e.id}`), j = await r.json(); if (!r.ok) throw new Error(r.status === 404 ? "FPL has no public team with that number, or it has no picks yet." : j.error); const x = j as EntryImport;
      setM((o) => ({ ...o, squad: x.squad.map(({ id, sell }) => ({ id, sell })), bank: x.bank ?? 0, free: x.free ?? 1, made: 0, chips: (x.chips as ChipName[] | null) ?? (s.nextGw ? chipsLeft(s.chips, [], s.nextGw) : []), confirmed: false, locks: o.locks.filter((i) => x.squad.some((q) => q.id === i)), origin: `Public picks from GW${x.gw}${x.freeHitSkipped ? ", before your Free Hit" : ""}`, entry: e.id, gw: x.gw })); go("today");
    } catch (x) { setErr(x instanceof TypeError ? "The FPL Z server cannot be reached." : x instanceof Error ? x.message : "The import failed."); } finally { setBusy(false); }
  };
  return { load, busy, err };
}
/** The test page cannot reach FPL, so the person opens their public picks and pastes the text. */
function PasteImport() {
  const { s, setM, go } = useApp(), [v, setV] = useState(""), [id, setId] = useState<number | null>(null), [text, setText] = useState(""), [err, setErr] = useState(""), gw = s.currentGw ?? 1;
  const put = (squad: { id: number; sell: number }[], bank: number, chips: string[], origin: string, entry?: number) => { setM((o) => ({ ...o, squad: squad.map((x) => ({ id: x.id, sell: x.sell })), bank, free: 1, made: 0, chips: chips as ChipName[], confirmed: false, locks: [], origin, entry, gw })); go("today"); };
  const load = () => { const r = readPicks(text, gw, s); if ("error" in r) return setErr(r.error); put(r.squad, r.bank ?? 0, r.chips, `Public picks from GW${gw}`, id ?? undefined); };
  const sample = () => { const q = popularSquad(s); put(q, 1000 - q.reduce((a, x) => a + x.sell, 0), s.nextGw ? chipsLeft(s.chips, [], s.nextGw) : [], "Sample team of the most-owned players"); };
  return <div className="stack"><form className="row end" noValidate onSubmit={(e) => { e.preventDefault(); const r = parseEntry(v); if ("error" in r) { setId(null); setErr(r.error); } else { setErr(""); setId(r.id); } }}><label style={{ flex: "1 1 260px" }}>FPL team link or number<input value={v} onChange={(e) => setV(e.target.value)} placeholder="fantasy.premierleague.com/entry/…" autoComplete="off" autoCapitalize="none" spellCheck={false} /></label><button className="primary">Load my team</button></form>
    {id && <div className="stack"><p>This test page cannot reach FPL by itself, so it needs one copy and paste.</p><ol className="steps"><li><a href={`https://fantasy.premierleague.com/api/entry/${id}/event/${gw}/picks/`} target="_blank" rel="noopener noreferrer">Open your Gameweek {gw} picks</a>. You will see a page of plain text.</li><li>Select all of it, copy it and paste it here.</li></ol><label>Text from the FPL page<textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></label><div><button type="button" className="primary" onClick={load} disabled={!text.trim()}>Show my squad</button></div></div>}
    <div aria-live="polite">{err && <p className="note err">{err}</p>}</div>
    <div><button type="button" onClick={sample}>Try it with a sample team</button></div></div>;
}
export const ImportForm = ({ label }: { label: string }) => (PREVIEW ? <PasteImport /> : <LinkImport label={label} />);
function LinkImport({ label }: { label: string }) {
  const { load, busy, err } = useImport(), [v, setV] = useState("");
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); void load(v); }} noValidate><div className="row end"><label style={{ flex: "1 1 260px" }}>FPL team link or number<input value={v} onChange={(e) => setV(e.target.value)} placeholder="fantasy.premierleague.com/entry/…" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="import-err" aria-invalid={err ? true : undefined} /></label><button className="primary" disabled={busy}>{busy ? "Loading your team" : label}</button></div><div id="import-err" aria-live="polite">{err && <p className="note err">{err}</p>}</div></form>;
}
export function Welcome() {
  const { go, s } = useApp();
  return <section className="hero welcome"><div className="hero-main"><div><h1>Paste your FPL link to see your team</h1><p>FPL Z loads your 15 players and suggests what to do before the Gameweek {s.nextGw} deadline.</p><ImportForm label="Load my team" />
    <details><summary>Where do I find my link?</summary><ol className="steps"><li>Sign in on the FPL website and open Points.</li><li>Copy the address of that page. It contains <b>/entry/</b> and a number.</li><li>Paste it above.</li></ol></details>
    <p className="muted small">FPL Z reads public picks only. It never asks for your FPL password. Your team number is saved only in this browser.</p>
    <div className="row"><button type="button" onClick={() => go("team")}>Build my squad by hand</button><button type="button" onClick={() => go("market")}>Just browse players</button></div></div></div><div className="pitch ghost" aria-hidden="true">{[1, 3, 5, 2].map((n) => <div className="line" key={n}>{Array.from({ length: n }, (_, i) => <span className="pick" key={i}><Shirt /></span>)}</div>)}<div className="line bench">{[1, 2, 3, 4].map((i) => <span className="pick" key={i}><Shirt /></span>)}</div></div></section>;
}
export function NewWeek() {
  const { s, m } = useApp(), { load, busy, err } = useImport(); if (PREVIEW || !m.entry || !m.gw || !s.currentGw || s.currentGw <= m.gw) return null;
  return <div className="note row between"><span>{err || `Your Gameweek ${s.currentGw} picks are public now. This squad is from Gameweek ${m.gw}.`}</span><button type="button" disabled={busy} onClick={() => void load(String(m.entry))}>{busy ? "Loading" : "Reload my team"}</button></div>;
}
