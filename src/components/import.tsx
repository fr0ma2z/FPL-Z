"use client";
import { useState } from "react";
import { parseEntry } from "@/lib/entry";
import { chipsLeft } from "@/lib/normalize";
import type { ChipName } from "@/lib/types";
import type { EntryImport } from "@/server/fpl";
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
export function ImportForm({ label }: { label: string }) {
  const { load, busy, err } = useImport(), [v, setV] = useState("");
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); void load(v); }} noValidate><div className="row end"><label style={{ flex: "1 1 260px" }}>FPL team link or number<input value={v} onChange={(e) => setV(e.target.value)} placeholder="fantasy.premierleague.com/entry/…" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="import-err" aria-invalid={err ? true : undefined} /></label><button className="primary" disabled={busy}>{busy ? "Loading your team" : label}</button></div><div id="import-err" aria-live="polite">{err && <p className="note err">{err}</p>}</div></form>;
}
export function Welcome() {
  const { go, s } = useApp();
  return <section className="panel welcome"><h1>Paste your FPL link to see your team</h1><p>FPL Z loads your 15 players and suggests what to do before the Gameweek {s.nextGw} deadline.</p><ImportForm label="Load my team" />
    <details><summary>Where do I find my link?</summary><ol className="list"><li>Sign in on the FPL website and open Points.</li><li>Copy the address of that page. It contains <b>/entry/</b> and a number.</li><li>Paste it above.</li></ol></details>
    <p className="muted small">FPL Z reads public picks only. It never asks for your FPL password. Your team number is saved only in this browser.</p>
    <div className="row"><button type="button" onClick={() => go("team")}>Build my squad by hand</button><button type="button" onClick={() => go("market")}>Just browse players</button></div></section>;
}
export function NewWeek() {
  const { s, m } = useApp(), { load, busy, err } = useImport(); if (!m.entry || !m.gw || !s.currentGw || s.currentGw <= m.gw) return null;
  return <div className="note row between"><span>{err || `Your Gameweek ${s.currentGw} picks are public now. This squad is from Gameweek ${m.gw}.`}</span><button type="button" disabled={busy} onClick={() => void load(String(m.entry))}>{busy ? "Loading" : "Reload my team"}</button></div>;
}
