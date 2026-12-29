"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { PREVIEW } from "@/lib/save";
import type { Snapshot } from "@/lib/types";
import { Clubs } from "./clubs";
import { Market } from "./market";
import { Planner } from "./planner";
import { PlayerSheet } from "./player";
import { Record_ } from "./record";
import { AppState, useApp, type Mode } from "./state";
import { Tabs } from "./tabs";
import { Team } from "./team";
import { Suggest, Today } from "./today";
const VIEWS: [string, string, () => React.ReactNode][] = [["today", "Today", Today], ["team", "My team", Team], ["market", "Players", Market], ["planner", "Planner", Planner], ["clubs", "Clubs", Clubs], ["record", "Track record", Record_]];
const EVENT = "fplz:nav", sub = (f: () => void) => { addEventListener("popstate", f); addEventListener(EVENT, f); return () => { removeEventListener("popstate", f); removeEventListener(EVENT, f); }; };
// The test page sits in a frame that keeps only a plain #view in its address, so the rest of its state stays in memory.
let mem = PREVIEW && typeof location !== "undefined" && location.hash.length > 1 ? `?view=${location.hash.slice(1)}` : "";
const search = () => (PREVIEW ? mem : location.search);
function useQuery() { const q = useSyncExternalStore(sub, search, () => ""), p = new URLSearchParams(q); return { view: p.get("view") ?? "today", mode: (p.get("mode") === "demo" ? "demo" : "live") as Mode, player: Number(p.get("player")) || null }; }
const href = (o: { view?: string; mode?: Mode; player?: number | null }) => { const p = new URLSearchParams(search()); for (const [k, v] of Object.entries(o)) if (v == null || v === "live") p.delete(k); else p.set(k, String(v)); return `?${p}`; };
const nav = (o: Parameters<typeof href>[0], replace = false) => { if (PREVIEW) { mem = href(o); const v = `#${new URLSearchParams(mem).get("view") ?? "today"}`; if (location.hash !== v) location.hash = v; dispatchEvent(new Event(EVENT)); return; } history[replace ? "replaceState" : "pushState"](null, "", href(o)); dispatchEvent(new Event(EVENT)); };

export function App() {
  const q = useQuery(), [data, setData] = useState<{ mode: Mode; s: Snapshot } | null>(null), [err, setErr] = useState<{ mode: Mode; text: string } | null>(null), [busy, setBusy] = useState(false), [now, setNow] = useState(() => Date.now()), [tick, setTick] = useState(0), [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the first client render must match the server's
  useEffect(() => setMounted(true), []);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!PREVIEW) return; const f = () => { const v = location.hash.slice(1) || "today"; if (v !== (new URLSearchParams(mem).get("view") ?? "today")) { mem = `?view=${v}`; dispatchEvent(new Event(EVENT)); } }; addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const mode = q.mode;
  useEffect(() => { if (!mounted) return; let on = true; const load = async () => { setBusy(true); try { const r = await fetch(`/api/snapshot?mode=${mode}`), j = await r.json(); if (!r.ok) throw new Error(j.error); if (on) { setData({ mode, s: j }); setErr(null); setNow(Date.now()); } } catch (e) { if (on) setErr({ mode, text: e instanceof TypeError ? "The FPL Z server cannot be reached." : e instanceof Error ? e.message : "Unknown error" }); } if (on) setBusy(false); }; void load(); return () => { on = false; }; }, [mode, tick, mounted]);
  const go = useCallback((view: string) => { nav({ view, player: null }); scrollTo(0, 0); }, []), open = useCallback((player: number) => nav({ player }), []), shut = useCallback(() => nav({ player: null }, true), []);
  const s = data?.mode === mode ? data.s : null, fail = err?.mode === mode ? err.text : null, View = (VIEWS.find(([v]) => v === q.view) ?? (q.view === "suggestions" ? ["", "", Suggest] as const : VIEWS[0]))[2];
  return <><header className="top"><div className="wrap"><a className="brand" href="?" onClick={(e) => { e.preventDefault(); go("today"); }}>FPL <b>Z</b></a><Tabs views={VIEWS.map(([v, n]) => [v, n])} view={VIEWS.some(([v]) => v === q.view) ? q.view : "today"} link={(v) => `?view=${v}${mode === "demo" ? "&mode=demo" : ""}`} go={go} /><div className="aside"><a href="?view=record" onClick={(e) => { e.preventDefault(); go("record"); }}>Track record</a></div></div></header>
    <div className="wrap">{!mounted || (!s && !fail) ? <main><div className="skeleton" role="status"><span className="sr">Loading players and fixtures</span></div></main> : !s ? <main><section className="panel" style={{ marginTop: "1rem" }}><h1>Live FPL data is not available</h1><p className="note err">{fail}</p><p>FPL Z will not show advice without real data. You can try again, or look around with invented players.</p><div className="row"><button type="button" className="primary" onClick={() => setTick(tick + 1)} disabled={busy}>{busy ? "Trying" : "Try again"}</button><button type="button" onClick={() => nav({ mode: "demo" })}>Open the demo</button></div></section></main>
      : <AppState key={`${mode}:${s.season}`} s={s} mode={mode} now={PREVIEW ? Date.parse(s.asOf) : now} open={open} go={go}><Bar clock={now} fail={fail} busy={busy} refresh={() => setTick(tick + 1)} /><main><View /></main>{q.player && <PlayerSheet key={q.player} id={q.player} close={shut} />}</AppState>}</div>
    <footer><div className="wrap"><p>FPL Z is an independent companion. It is not connected to the Premier League and never makes transfers for you. Forecasts are estimates.</p></div></footer></>;
}
function Bar({ clock, fail, busy, refresh }: { clock: number; fail: string | null; busy: boolean; refresh: () => void }) {
  const { s, mode, time, tz, setTz } = useApp(), left = s.deadline ? Date.parse(s.deadline) - clock : null, h = left == null ? 0 : Math.floor(left / 3.6e6);
  const at = time(s.sources[0]?.retrievedAt ?? null);
  return <><div className="status"><p><b>Gameweek {s.nextGw ?? "–"}</b>, <span className={left != null && left > 0 ? "date" : undefined}>deadline {time(s.deadline)}, </span>{left != null && left > 0 ? `${h >= 48 ? `${Math.floor(h / 24)} days` : h >= 1 ? `${h} h ${Math.floor((left % 3.6e6) / 6e4)} min` : `${Math.ceil(left / 6e4)} min`} left` : left != null ? "passed" : ""}</p><button type="button" className="quiet menu-button" popoverTarget="info">Data and time</button></div>
    <div id="info" popover="auto" className="menu"><label>Time zone<select value={tz} onChange={(e) => setTz(e.target.value)}><option value="Europe/Skopje">Skopje</option><option value="Europe/London">London</option><option value="device">This device</option><option value="UTC">UTC</option></select></label>
      {mode === "demo" ? <p>The demo has no live data.</p> : <ul className="list">{s.sources.map((x) => <li key={x.name}>{x.name}<br /><span className="muted">{time(x.retrievedAt)}{x.error ? `. ${x.error}` : ""}</span></li>)}<li>Forecast built from {s.forecast.trainedOnGws} finished gameweeks. Scoring rules from {s.rules.source === "feed" ? "FPL's feed" : "FPL Z's checked list"}.</li></ul>}
      {!PREVIEW && <button type="button" onClick={refresh} disabled={busy}>{busy ? "Refreshing" : "Refresh"}</button>}</div>
    {PREVIEW && <p className="muted small">Test copy, FPL data saved {time(s.asOf)}{left != null && left <= 0 ? `. The Gameweek ${s.nextGw} deadline has passed` : ""}.</p>}
    {mode === "demo" ? <div className="note warn row between"><span>Demo: every club, player and number here is invented.</span><button type="button" onClick={() => nav({ mode: "live" })}>Use live data</button></div> : s.sources.some((x) => x.stale) && <p className="note warn">Some FPL data is out of date. The last good copy is from {at}.</p>}
    {fail && <p className="note err">Refresh failed: {fail} You are looking at the previous copy.</p>}</>;
}
