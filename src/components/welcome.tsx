"use client";
import { useRef, useState } from "react";
import { parseEntry, popularSquad } from "@/lib/entry";
import { chipsLeft } from "@/lib/normalize";
import { Door } from "./bits";
import { nav } from "./nav";
import { Act, Screen, Sheet, Title } from "./shell";
import { useApp } from "./state";
import { useImport } from "./team";

/** The first screen. A copied link is enough: one tap pastes it and the team loads. */
export function Welcome() {
  const { s, setM, mode } = useApp(), { load, busy, err, clear } = useImport(), [v, setV] = useState(""), box = useRef<HTMLInputElement>(null);
  const change = (t: string) => { const pasted = t.length - v.length > 6; setV(t); clear(); if (pasted && !("error" in parseEntry(t))) void load(t); };
  const paste = async () => { try { const t = (await navigator.clipboard.readText()).trim(); if (t && !("error" in parseEntry(t))) { setV(t); void load(t); return; } } catch { /* the browser said no, so the person types or pastes by hand */ } box.current?.focus(); };
  const example = () => setM((o) => { const q = popularSquad(s); return { ...o, squad: q, bank: 1000 - q.reduce((a, x) => a + x.sell, 0), free: 1, made: 0, chips: s.nextGw ? chipsLeft(s.chips, [], s.nextGw) : [], confirmed: true, origin: "Example team of the most-owned players", entry: undefined, picked: undefined, set: undefined, recent: [], season: undefined, gw: undefined }; });
  return <Screen title="FPL Z" hero={<p className="big-line">Know your best move before every deadline</p>} act={v ? <Act mid type="submit" form="link" disabled={busy}>{busy ? "Loading your team" : "Show my team"}</Act> : <Act mid onClick={() => void paste()} disabled={busy} sub="The address of your FPL Points page">Paste my FPL link</Act>}>
    <form id="link" noValidate onSubmit={(e) => { e.preventDefault(); void load(v); }} style={{ paddingTop: 18 }}><label>FPL team link or number<span className="field"><input ref={box} value={v} onChange={(e) => change(e.target.value)} placeholder="fantasy.premierleague.com/entry/…" inputMode="url" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go" aria-invalid={err ? true : undefined} aria-describedby="link-err" /></span></label><p id="link-err" role="alert" className="bad small" style={{ minHeight: 12, paddingTop: err ? 10 : 0 }}>{err}</p></form>
    <Door title="Where is my link?" onClick={() => nav({ sheet: "link" })} />{mode === "live" && <Door title="Try it with an example team" onClick={example} />}<Door title="Add my players by hand" onClick={() => nav({ over: "team" })} last />
    <p className="two small" style={{ paddingTop: 14 }}>Never asks for your FPL password. Your team stays in this browser. FPL Z is not connected to the Premier League.</p></Screen>;
}
export function LinkSheet() {
  return <Sheet cap={<Title>Where is my link?</Title>}><ol className="count"><li>Open <b>fantasy.premierleague.com</b> in your browser and sign in.</li><li>Tap <b>Points</b>.</li><li>Copy the address of that page. It has <b>/entry/</b> and a number in it.</li><li>Come back and tap <b>Paste my FPL link</b>.</li></ol><p className="two small">The FPL app has no address to copy, so use the website. The number alone works too.</p></Sheet>;
}
