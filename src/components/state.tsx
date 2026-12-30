"use client";
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";
import type { Manager } from "@/lib/decision";
import { demoPicked, demoSquad } from "@/lib/demo";
import type { LogEntry } from "@/lib/review";
import type { Club, Player, Pos, Snapshot } from "@/lib/types";
import type { Mode } from "./nav";

export const OFFLINE = "FPL Z cannot be reached. Check your connection.";
/** What the Players list shows. Kept here so it survives a change of tab. */
export interface Filter { q: string; pos: 0 | Pos; key: string; ahead: number; back: number; team: number; max: number; who: "all" | "mine" | "watch" | "fit" }
export const FILTER: Filter = { q: "", pos: 0, key: "xp", ahead: 5, back: 5, team: 0, max: 0, who: "all" };
interface Ctx {
  s: Snapshot; mode: Mode; m: Manager; setM: (f: (m: Manager) => Manager) => void; now: number;
  player: (id: number) => Player; club: (id: number) => Club;
  /** Expected points in one gameweek, or 0 when there is no forecast. */
  xp: (id: number, gw?: number) => number;
  tz: string; setTz: (x: string) => void; time: (iso: string | null, how?: "short" | "day") => string;
  log: LogEntry[]; setLog: (f: (l: LogEntry[]) => LogEntry[]) => void; clearAll: () => void; saveFailed: boolean;
  filter: Filter; setFilter: (f: Partial<Filter>) => void;
  /** The swap being tried by hand. */
  trial: Trial; setTrial: (t: Trial) => void; weeks: number; setWeeks: (n: number) => void;
  refresh: () => void; busy: boolean; fail: string | null;
}
export interface Trial { out: number; in: number; /** Chosen by the person, so the app's own suggestion is not filled in. */ own?: boolean }
const C = createContext<Ctx | null>(null);
export const useApp = () => { const c = use(C); if (!c) throw new Error("useApp outside provider"); return c; };
const read = <T,>(k: string, f: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : f; } catch { return f; } };
export const EMPTY: Manager = { squad: [], bank: 0, free: 1, made: 0, chips: [], confirmed: false, origin: "", locks: [], excludes: [], watch: [] };
const demoManager = (s: Snapshot): Manager => ({ ...EMPTY, squad: demoSquad(s), bank: 4, confirmed: true, chips: ["wildcard", "freehit", "bboost", "3xc"], origin: "Invented demo squad", gw: s.currentGw ?? undefined, picked: demoPicked(s) });
/** A player FPL no longer lists still has a row, so an old saved squad never breaks the page. */
const gone = (id: number): Player => ({ id, code: 0, name: "Left the game", team: 0, pos: 3, cost: 0, status: "u", chance: 0, news: "FPL no longer lists this player.", newsAdded: null, newsLink: null, eligible: false, epNext: null, owned: null, inEvent: null, outEvent: null, inTotal: null, outTotal: null, costEvent: null, costStart: null, priceLikelihood: null, starts: null, minutes: null, points: null, form: null, goals: null, assists: null, xg: null, xa: null, xgi: null, xgc: null, cs: null, saves: null, bonus: null, dc: null, x: {}, pens: null, corners: null, freeKicks: null });

export function AppState({ s, mode, now, refresh, busy, fail, children }: { s: Snapshot; mode: Mode; now: number; refresh: () => void; busy: boolean; fail: string | null; children: ReactNode }) {
  // Player IDs change every season, so a saved squad belongs to one season and one mode.
  const key = `fplz:${mode}:${s.season}`;
  const [m, setMgr] = useState<Manager>(() => read(`${key}:manager`, mode === "demo" ? demoManager(s) : EMPTY)), [log, putLog] = useState<LogEntry[]>(() => read(`${key}:log`, []));
  const [tz, setZone] = useState(() => read("fplz:tz", "Europe/Skopje")), [saveFailed, setFailed] = useState(false), [filter, putFilter] = useState(FILTER), [trial, setTrial] = useState<Trial>({ out: 0, in: 0 }), [weeks, setWeeks] = useState(5);
  const write = useCallback((k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { setFailed(true); } }, []);
  const value = useMemo<Ctx>(() => {
    const ps = new Map(s.players.map((p) => [p.id, p])), cs = new Map(s.clubs.map((c) => [c.id, c])), timeZone = tz === "device" ? undefined : tz, day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
    const time: Ctx["time"] = (iso, how) => {
      if (!iso) return "not set"; const d = new Date(iso), hm = { hour: "2-digit", minute: "2-digit", timeZone } as const;
      return new Intl.DateTimeFormat("en-GB", how === "short" && day(d) === day(new Date(now)) ? hm : how ? { weekday: "short", ...hm } : { weekday: "short", day: "numeric", month: "short", ...hm }).format(d);
    };
    return { s, mode, m, now, setM: (f) => setMgr((x) => { const next = f(x); write(`${key}:manager`, next); return next; }), player: (id) => ps.get(id) ?? gone(id), club: (id) => cs.get(id) ?? { id, code: 0, name: "No club", short: "?" }, xp: (id, gw) => s.forecast.players[id]?.gws[gw ?? s.forecast.gws[0]]?.xp ?? 0,
      tz, setTz: (x) => { setZone(x); write("fplz:tz", x); }, time, log, setLog: (f) => putLog((l) => { const next = f(l); write(`${key}:log`, next); return next; }), saveFailed, filter, setFilter: (f) => putFilter((x) => ({ ...x, ...f })), trial, setTrial, weeks, setWeeks, refresh, busy, fail,
      clearAll: () => { try { for (const k of Object.keys(localStorage)) if (k.startsWith("fplz:")) localStorage.removeItem(k); } catch { /* storage is blocked, so nothing was saved */ } putLog([]); setMgr(EMPTY); } };
  }, [s, mode, m, now, tz, log, key, write, saveFailed, filter, trial, weeks, refresh, busy, fail]);
  return <C value={value}>{children}</C>;
}
