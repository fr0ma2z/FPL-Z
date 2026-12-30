"use client";
import { useRef, useState } from "react";
import { parseEntry, popularSquad } from "@/lib/entry";
import { chipsLeft } from "@/lib/normalize";
import { Door, Jersey } from "./bits";
import { nav } from "./nav";
import { EMPTY_PITCH, type Scene } from "./pitch";
import { Icon, Sheet, Title } from "./shell";
import { useApp } from "./state";
import { useImport } from "./team";

export const NOBODY = EMPTY_PITCH(<Jersey k={["#d9dcd4", "#d9dcd4"]} />);
/** The first screen: an empty pitch waiting for a team. A copied link is enough, one tap pastes it and the players walk on. */
export function useWelcome(): Scene {
  const { load, busy, err, clear } = useImport(), [v, setV] = useState(""), box = useRef<HTMLInputElement>(null);
  const change = (t: string) => { const pasted = t.length - v.length > 6; setV(t); clear(); if (pasted && !("error" in parseEntry(t))) void load(t); };
  const paste = async () => { try { const t = (await navigator.clipboard.readText()).trim(); if (t && !("error" in parseEntry(t))) { setV(t); void load(t); return; } } catch { /* the browser said no, so the person types or pastes by hand */ } box.current?.focus(); };
  return { id: "welcome", title: "FPL Z", sub: "Know your best move before every deadline", men: NOBODY, wait: busy, bar: { tab: "today", go: v ? { text: busy ? "Loading your team" : "Show my team", form: "link", off: busy } : { text: "Paste my FPL link", onClick: () => void paste(), off: busy } },
    board: <form id="link" className="link" noValidate onSubmit={(e) => { e.preventDefault(); void load(v); }}><label className="field"><span className="sr">FPL team link or number</span><input ref={box} value={v} onChange={(e) => change(e.target.value)} placeholder="FPL team link or number" inputMode="url" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go" aria-invalid={err ? true : undefined} aria-describedby="link-err" />{v && !busy && <button type="button" aria-label="Clear" onClick={() => { setV(""); clear(); box.current?.focus(); }}><Icon name="x" /></button>}</label>
      {err ? <p id="link-err" role="alert">{err}</p> : <p id="link-err"><button type="button" onClick={() => nav({ sheet: "link" })}>Where is my link?</button><button type="button" onClick={() => nav({ sheet: "start" })}>Other ways to start</button></p>}</form> };
}
export function LinkSheet() {
  return <Sheet cap={<Title>Where is my link?</Title>}><ol className="count"><li>Open <b>fantasy.premierleague.com</b> in your browser and sign in.</li><li>Tap <b>Points</b>.</li><li>Copy the address of that page. It has <b>/entry/</b> and a number in it.</li><li>Come back and tap <b>Paste my FPL link</b>.</li></ol><p className="two small">The FPL app has no address to copy, so use the website. The number alone works too.</p></Sheet>;
}
/** For people without a link at hand. */
export function StartSheet() {
  const { s, setM, mode } = useApp();
  const example = () => { nav({ sheet: null }, true); setM((o) => { const q = popularSquad(s); return { ...o, squad: q, bank: 1000 - q.reduce((a, x) => a + x.sell, 0), free: 1, made: 0, chips: s.nextGw ? chipsLeft(s.chips, [], s.nextGw) : [], confirmed: true, origin: "Example team of the most-owned players", entry: undefined, picked: undefined, set: undefined, recent: [], season: undefined, gw: undefined }; }); };
  return <Sheet cap={<Title>Other ways to start</Title>}><nav aria-label="Start">{mode === "live" && <Door title="Try it with an example team" sub="The most-owned players in FPL" onClick={example} />}<Door last title="Add my players by hand" onClick={() => nav({ sheet: null, over: "team" }, true)} /></nav><p className="two small">Never asks for your FPL password. Your team stays in this browser. FPL Z is not connected to the Premier League.</p></Sheet>;
}
