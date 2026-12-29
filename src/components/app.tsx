"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { PREVIEW } from "@/lib/save";
import type { Snapshot } from "@/lib/types";
import { TeamAnalysis } from "./analysis";
import { Clubs } from "./clubs";
import { Plan } from "./plan";
import { PlayerSheet } from "./player";
import { Players } from "./players";
import { Record_ } from "./record";
import { AppState, useApp, type Mode } from "./state";
import { Stats } from "./stats";
import { Suggest } from "./suggest";
import { Tabs } from "./tabs";
import { Team } from "./team";
import { Today } from "./today";
/** Three places. Everything else opens from one of them and keeps its tab lit. */
const TABS: [string, string][] = [["today", "My team"], ["market", "Players"], ["planner", "Plan"]];
const VIEWS: Record<string, { tab: string; view: () => React.ReactNode }> = { today: { tab: "today", view: Today }, suggestions: { tab: "today", view: Suggest }, analysis: { tab: "today", view: TeamAnalysis }, team: { tab: "today", view: Team }, market: { tab: "market", view: Players }, stats: { tab: "market", view: Stats }, planner: { tab: "planner", view: Plan }, clubs: { tab: "planner", view: Clubs }, record: { tab: "today", view: Record_ } };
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
  const s = data?.mode === mode ? data.s : null, fail = err?.mode === mode ? err.text : null, here = VIEWS[q.view] ?? VIEWS.today, View = here.view;
  return <><header className="top"><div className="wrap"><a className="brand" href="?" onClick={(e) => { e.preventDefault(); go("today"); }}>FPL <b>Z</b></a><Tabs views={TABS} view={here.tab} link={(v) => `?view=${v}${mode === "demo" ? "&mode=demo" : ""}`} go={go} /><div className="aside" id="aside">{s && <Clock s={s} now={now} />}<button type="button" className="menu-button" popoverTarget="info" aria-label="Menu" disabled={!s}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 8h14M5 16h14" /></svg></button></div></div></header>
    <div className="wrap">{!mounted || (!s && !fail) ? <main><div className="skeleton" role="status"><span className="sr">Loading players and fixtures</span></div></main> : !s ? <main><section className="panel" style={{ marginTop: "1rem" }}><h1>Live FPL data is not available</h1><p className="note err">{fail}</p><p>FPL Z will not show advice without real data. You can try again, or look around with invented players.</p><div className="row"><button type="button" className="primary" onClick={() => setTick(tick + 1)} disabled={busy}>{busy ? "Trying" : "Try again"}</button><button type="button" onClick={() => nav({ mode: "demo" })}>Open the demo</button></div></section></main>
      : <AppState key={`${mode}:${s.season}`} s={s} mode={mode} now={PREVIEW ? Date.parse(s.asOf) : now} open={open} go={go}><Bar clock={now} fail={fail} busy={busy} refresh={() => setTick(tick + 1)} /><main><View /></main>{q.player && <PlayerSheet key={q.player} id={q.player} close={shut} />}</AppState>}</div>
    <footer><div className="wrap"><p>FPL Z is an independent companion. It is not connected to the Premier League and never makes transfers for you. Forecasts are estimates.</p></div></footer></>;
}
function Clock({ s, now }: { s: Snapshot; now: number }) {
  if (!s.deadline || !s.nextGw) return null; const left = Date.parse(s.deadline) - now, h = Math.floor(left / 3.6e6);
  return <span className="clock"><b>GW{s.nextGw}</b> {left <= 0 ? "deadline passed" : h >= 48 ? `in ${Math.floor(h / 24)} days` : h >= 1 ? `in ${h}h ${Math.floor((left % 3.6e6) / 6e4)}m` : `in ${Math.ceil(left / 6e4)}m`}</span>;
}
function Bar({ clock, fail, busy, refresh }: { clock: number; fail: string | null; busy: boolean; refresh: () => void }) {
  const { s, mode, time, tz, setTz, go } = useApp(), left = s.deadline ? Date.parse(s.deadline) - clock : null, at = time(s.sources[0]?.retrievedAt ?? null), to = (v: string) => { document.getElementById("info")?.hidePopover(); go(v); };
  return <><div id="info" popover="auto" className="menu"><nav aria-label="More" className="menu-links">{[["team", "Team settings"], ["stats", "Every FPL stat"], ["clubs", "Club table"], ["record", "Track record"]].map(([v, n]) => <button type="button" key={v} onClick={() => to(v)}>{n}</button>)}</nav>
      <label>Time zone<select value={tz} onChange={(e) => setTz(e.target.value)}><option value="Europe/Skopje">Skopje</option><option value="Europe/London">London</option><option value="device">This device</option><option value="UTC">UTC</option></select></label>
      {mode === "demo" ? <p>The demo has no live data.</p> : <details className="more"><summary>Data updated {at}</summary><ul className="list">{s.sources.map((x) => <li key={x.name}>{x.name}<br /><span className="muted">{time(x.retrievedAt)}{x.error ? `. ${x.error}` : ""}</span></li>)}<li>Forecast built from {s.forecast.trainedOnGws} finished gameweeks. Scoring rules from {s.rules.source === "feed" ? "FPL's feed" : "FPL Z's checked list"}.</li></ul></details>}
      {!PREVIEW && <button type="button" onClick={refresh} disabled={busy}>{busy ? "Refreshing" : "Refresh"}</button>}</div>
    {PREVIEW && <p className="saved small">Test copy with FPL data from {time(s.asOf)}{left != null && left <= 0 ? `. The Gameweek ${s.nextGw} deadline has passed` : ""}</p>}
    {mode === "demo" ? <div className="note warn row between"><span>Demo: every club, player and number here is invented.</span><button type="button" onClick={() => nav({ mode: "live" })}>Use live data</button></div> : s.sources.some((x) => x.stale) && <p className="note warn">Some FPL data is out of date. The last good copy is from {at}.</p>}
    {fail && <p className="note err">Refresh failed: {fail} You are looking at the previous copy.</p>}</>;
}
