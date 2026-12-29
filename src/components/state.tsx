"use client";
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";
import type { Manager, Source } from "@/lib/decision";
import { demoSquad } from "@/lib/demo";
import type { LogEntry } from "@/lib/review";
import type { Club, Player, Snapshot } from "@/lib/types";

export type Mode = "live" | "demo";
interface Ctx {
  s: Snapshot; mode: Mode; m: Manager; setM: (f: (m: Manager) => Manager) => void; now: number;
  player: (id: number) => Player | undefined; club: (id: number) => Club; open: (id: number) => void;
  source: Source; setSource: (x: Source) => void; tz: string; setTz: (x: string) => void; time: (iso: string | null) => string;
  log: LogEntry[]; addLog: (e: LogEntry) => void; clearAll: () => void; go: (view: string) => void; saveFailed: boolean;
}
const C = createContext<Ctx | null>(null);
export const useApp = () => { const c = use(C); if (!c) throw new Error("useApp outside provider"); return c; };
const read = <T,>(k: string, f: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : f; } catch { return f; } };
const empty: Manager = { squad: [], bank: 0, free: 1, made: 0, chips: [], confirmed: false, origin: "", locks: [], excludes: [], watch: [] };

export function AppState({ s, mode, now, open, go, children }: { s: Snapshot; mode: Mode; now: number; open: (id: number) => void; go: (v: string) => void; children: ReactNode }) {
  // Player IDs change every season, so a saved squad belongs to one season and one mode.
  const key = `fplz:${mode}:${s.season}`;
  const [m, setMgr] = useState<Manager>(() => read(`${key}:manager`, mode === "demo" ? { ...empty, squad: demoSquad(s), bank: 4, confirmed: true, chips: ["wildcard", "freehit", "bboost", "3xc"], origin: "Invented demo squad" } : empty));
  const [log, setLog] = useState<LogEntry[]>(() => read(`${key}:log`, []));
  const [source, setSrc] = useState<Source>(() => read("fplz:source", "fplz")), [tz, setZone] = useState(() => read("fplz:tz", "Europe/Skopje")), [saveFailed, setFailed] = useState(false);
  const write = useCallback((k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { setFailed(true); } }, []);
  const value = useMemo<Ctx>(() => {
    const ps = new Map(s.players.map((p) => [p.id, p])), cs = new Map(s.clubs.map((c) => [c.id, c]));
    return { s, mode, m, now, setM: (f) => { const next = f(m); setMgr(next); write(`${key}:manager`, next); }, player: (id) => ps.get(id), club: (id) => cs.get(id) ?? { id, code: 0, name: "Unknown club", short: "?" }, open, go, source, setSource: (x) => { setSrc(x); write("fplz:source", x); }, tz, setTz: (x) => { setZone(x); write("fplz:tz", x); },
      time: (iso) => (iso ? new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: tz === "device" ? undefined : tz }).format(new Date(iso)) : "not set"),
      log, addLog: (e) => { const next = [...log, e]; setLog(next); write(`${key}:log`, next); }, saveFailed,
      clearAll: () => { try { for (const k of Object.keys(localStorage)) if (k.startsWith("fplz:")) localStorage.removeItem(k); } catch { /* storage is blocked, so nothing was saved */ } setLog([]); setMgr(empty); } };
  }, [s, mode, m, now, open, go, source, tz, log, key, write, saveFailed]);
  return <C value={value}>{children}</C>;
}
