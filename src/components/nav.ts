"use client";
import { useSyncExternalStore } from "react";
export type Mode = "live" | "demo";
/** Where the person is: one of three tabs, and up to three layers over it. The address holds all of it, so the phone's back gesture closes the top layer. */
export interface Place { tab: string; over: string | null; sheet: string | null; player: number | null; mode: Mode }
export type To = Partial<Record<"view" | "over" | "sheet" | "player" | "mode", string | number | null>>;
export const TABS: [string, string][] = [["today", "My team"], ["market", "Players"], ["planner", "Plan"]];
/** Addresses from before the layers existed still open the right thing. */
const OLD: Record<string, string> = { suggestions: "today", analysis: "today", team: "today", record: "today", stats: "market", clubs: "planner" };
const EVENT = "fplz:nav", sub = (f: () => void) => { addEventListener("popstate", f); addEventListener(EVENT, f); return () => { removeEventListener("popstate", f); removeEventListener(EVENT, f); }; };
const depth = () => ((history.state as { fplz?: number } | null)?.fplz ?? 0);
export function usePlace(): Place {
  const p = new URLSearchParams(useSyncExternalStore(sub, () => location.search, () => "")), v = p.get("view") ?? "today", old = OLD[v];
  return { tab: old ?? (TABS.some(([t]) => t === v) ? v : "today"), over: p.get("over") ?? (old ? v : null), sheet: p.get("sheet"), player: Number(p.get("player")) || null, mode: p.get("mode") === "demo" ? "demo" : "live" };
}
export function href(to: To): string {
  const p = new URLSearchParams(location.search), v = p.get("view");
  if (v && OLD[v]) { p.set("view", OLD[v]); if (!p.has("over")) p.set("over", v); }
  for (const [k, x] of Object.entries(to)) if (x == null || x === "live" || (k === "view" && x === "today")) p.delete(k); else p.set(k, String(x));
  return `?${p}`;
}
export function nav(to: To, replace = false) {
  if (replace) history.replaceState({ ...history.state, fplz: depth() }, "", href(to)); else history.pushState({ fplz: depth() + 1 }, "", href(to));
  dispatchEvent(new Event(EVENT));
}
/** Closes a layer. If this visit opened it, that is one step back in the history. If the person arrived on it, the address is rewritten. */
export const shut = (layer: "over" | "sheet" | "player") => { if (depth() > 0) history.back(); else nav({ [layer]: null }, true); };
