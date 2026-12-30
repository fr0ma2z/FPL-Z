"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Snapshot } from "@/lib/types";
import { Cloth } from "./bits";
import { ClubSheet } from "./club";
import { ScoreSheet, useHome } from "./home";
import { Learning } from "./learning";
import { MenuSheet } from "./menu";
import { nav, shut, usePlace, type Mode, type Place } from "./nav";
import { Stage } from "./pitch";
import { Analysis, Chips, Fixtures, usePlanScene, WeekSheet } from "./plan";
import { CompareSheet, PlayerSheet } from "./player";
import { FilterSheet, PlayersPanel, usePlayersScene } from "./players";
import { Settings } from "./settings";
import { Slot } from "./shell";
import { AppState, OFFLINE, useApp } from "./state";
import { useSteps } from "./steps";
import { Clubs, Stats } from "./tables";
import { useSync } from "./team";
import { LinkSheet, NOBODY, StartSheet, useWelcome } from "./welcome";
import { SwapSheet, Why } from "./why";

const OVER: Record<string, () => ReactNode> = { chips: Chips, analysis: Analysis, team: Settings, record: Learning, stats: Stats, clubs: Clubs, fixtures: Fixtures };
const SHEET: Record<string, () => ReactNode> = { menu: MenuSheet, score: ScoreSheet, filter: FilterSheet, why: Why, swap: SwapSheet, link: LinkSheet, start: StartSheet };
/** The last good copy opens the app at once. A fresh one replaces it a moment later. */
const STORE = "fplz-data-1", address = (mode: Mode) => `/api/snapshot?mode=${mode}`;
const saved = async (mode: Mode): Promise<Snapshot | null> => { try { const r = await (await caches.open(STORE)).match(address(mode)); return r ? ((await r.json()) as Snapshot) : null; } catch { return null; } };
const save = async (mode: Mode, r: Response) => { try { await (await caches.open(STORE)).put(address(mode), r); } catch { /* private windows have no store */ } };
const FRESH = 6 * 60_000;

export function App() {
  const place = usePlace(), { mode } = place, [data, setData] = useState<{ mode: Mode; s: Snapshot } | null>(null), [err, setErr] = useState<{ mode: Mode; text: string } | null>(null), [busy, setBusy] = useState(false), [now, setNow] = useState(() => Date.now()), [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the first client render must match the server's
  useEffect(() => setMounted(true), []);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t); }, []);
  const load = useCallback(async (on: () => boolean) => {
    setBusy(true);
    try {
      const get = async () => { const r = await fetch(address(mode)), keep = r.clone(), j = await r.json(); if (!r.ok) throw new Error(j.error); if (on()) { setData({ mode, s: j }); setErr(null); setNow(Date.now()); void save(mode, keep); } return j as Snapshot; };
      // The hosting network may answer with an older copy while it fetches a new one, so look once more shortly after.
      const s = await get(); if (mode === "live" && Date.now() - Date.parse(s.asOf) > FRESH) { await new Promise((r) => setTimeout(r, 4000)); if (on()) await get(); }
    } catch (e) { if (on()) setErr({ mode, text: e instanceof TypeError ? OFFLINE : e instanceof Error ? e.message : "Unknown error" }); }
    if (on()) setBusy(false);
  }, [mode]);
  useEffect(() => {
    if (!mounted) return; let live = true; const on = () => live;
    void saved(mode).then((s) => { if (live && s) setData((d) => (d?.mode === mode ? d : { mode, s })); }); void Promise.resolve().then(() => load(on));
    // Coming back to the app after a while is a fresh visit.
    let left = 0; const back = () => { if (document.hidden) left = Date.now(); else if (left && Date.now() - left > FRESH) void load(on); }; document.addEventListener("visibilitychange", back);
    return () => { live = false; document.removeEventListener("visibilitychange", back); };
  }, [mode, mounted, load]);
  const s = data?.mode === mode ? data.s : null, fail = err?.mode === mode ? err.text : null, refresh = useCallback(() => void load(() => true), [load]);
  return <div className="app"><Cloth />{s ? <AppState key={`${mode}:${s.season}`} s={s} mode={mode} now={now} refresh={refresh} busy={busy} fail={fail}><Shell place={place} /></AppState>
    : <Stage scene={{ id: fail ?? "loading", title: !fail ? "FPL Z" : fail === OFFLINE ? "You are offline" : "FPL is not answering", sub: fail ? "FPL Z never gives advice without real data. Try again in a minute." : "Loading players and fixtures", men: NOBODY, wait: !fail || busy, board: fail ? <button type="button" className="demo-door" onClick={() => nav({ mode: "demo" })}>Look around with invented players</button> : undefined, bar: { tab: place.tab, go: fail ? { text: busy ? "Trying" : "Try again", off: busy, onClick: refresh } : { text: "Loading", off: true } } }} />}</div>;
}
/** One pitch for the whole app. Each tab and each step only changes who stands where and what is written over it. */
function Shell({ place: { tab, over, sheet, player } }: { place: Place }) {
  const { m, mode } = useApp(), late = useSync(), file = /^(week|club)-\d+$/.test(sheet ?? ""), open = over === "suggestions", was = useRef(open);
  const steps = useSteps(open), home = useHome(late), welcome = useWelcome(), plan = usePlanScene(tab === "planner" && !open), base = m.squad.length ? home : welcome, players = usePlayersScene(tab === "market" && !open, base.men), list = tab === "market" && !open;
  const scene = steps?.scene ?? (list ? players : tab === "planner" ? plan : base), layer = (name: string, map: Record<string, () => ReactNode>) => { const View = map[name]; return View ? <View /> : null; };
  // A screen reader hears each new step, and the button that opened the steps gets the focus back.
  useEffect(() => { const to = (q: string) => { if (!document.querySelector("dialog[open]")) document.querySelector<HTMLElement>(q)?.focus({ preventScroll: true }); }; if (open) to(".sign h1"); else if (was.current) to(".go"); was.current = open; }, [open, scene.id]);
  useEffect(() => { if (!open) return; const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) shut("over"); }; addEventListener("keydown", key); return () => removeEventListener("keydown", key); }, [open]);
  return <><Stage scene={scene}><Slot value={list ? "list" : null} close={() => {}}>{() => <PlayersPanel />}</Slot>{mode === "demo" && <p className="demo">Demo. Every club, player and number is invented.</p>}</Stage>
    <Slot value={over && OVER[over] ? over : null} close={() => shut("over")}>{(v) => layer(v, OVER)}</Slot>
    <Slot value={player} close={() => shut("player")}>{(id) => <PlayerSheet id={id} />}</Slot>
    <Slot value={file || (sheet && SHEET[sheet]) || (sheet === "more" && steps?.more) || (sheet === "compare" && player) ? sheet : null} close={() => shut("sheet")}>{(v) => (v === "compare" ? <Compared id={player} /> : v === "more" ? steps?.more : v.startsWith("week-") ? <WeekSheet gw={Number(v.slice(5))} /> : v.startsWith("club-") ? <ClubSheet id={Number(v.slice(5))} /> : layer(v, SHEET))}</Slot></>;
}
/** Keeps its player while it slides away after the address has already moved on. */
function Compared({ id }: { id: number | null }) { const [kept] = useState(id); return kept ? <CompareSheet id={kept} /> : null; }
