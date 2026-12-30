"use client";
import { useEffect, useState } from "react";
import { blockers } from "@/lib/advice";
import type { Answer } from "@/lib/answer";
import { work, type Jobs, type Kind } from "@/lib/brain";
import type { Snapshot } from "@/lib/types";
import { useApp } from "./state";

interface Wait { s: Snapshot; kind: Kind; ask: Jobs[Kind]["ask"]; ok: (x: unknown) => void; no: (e: Error) => void }
let worker: Worker | null | undefined, sent: Snapshot | null = null, n = 0;
const waiting = new Map<number, Wait>();
/** Where a worker cannot start, the page does the sum itself after it has painted. */
const here = (w: Wait) => setTimeout(() => { try { w.ok(work(w.s, w.kind, w.ask as never)); } catch (e) { w.no(e as Error); } }, 30);
function start(): Worker | null {
  try {
    const w = new Worker(new URL("../lib/brain.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<{ id: number; ok?: unknown; no?: string }>) => { const x = waiting.get(e.data.id); waiting.delete(e.data.id); if (e.data.no != null) x?.no(new Error(e.data.no)); else x?.ok(e.data.ok); };
    w.onerror = () => { worker = null; const all = [...waiting.values()]; waiting.clear(); all.forEach(here); };
    return w;
  } catch { return null; }
}
const run = <K extends Kind>(s: Snapshot, kind: K, ask: Jobs[K]["ask"]) => new Promise<unknown>((ok, no) => {
  if (worker === undefined) worker = start(); const w = { s, kind, ask, ok, no } as Wait; if (!worker) return void here(w);
  const id = ++n; waiting.set(id, w); worker.postMessage({ id, kind, ask, snap: sent === s ? undefined : s }); sent = s;
});
type Done<K extends Kind> = { data: Jobs[K]["get"]; error?: undefined } | { data?: undefined; error: string };
const done = new Map<string, Done<Kind>>();
/** The result of one sum, or null while it is being worked out. Results are kept, so going back to a screen shows them at once. */
export function useWork<K extends Kind>(kind: K, ask: Jobs[K]["ask"] | null): Done<K> | null {
  const { s } = useApp(), key = ask ? `${s.mode}|${s.asOf}|${kind}|${JSON.stringify(ask)}` : null, [, draw] = useState(0);
  useEffect(() => {
    if (!key || !ask || done.has(key)) return; let on = true;
    void run(s, kind, ask).then((data) => ({ data }) as Done<Kind>, (e: Error) => ({ error: e.message })).then((r) => { if (done.size > 60) done.delete(done.keys().next().value!); done.set(key, r); if (on) draw((x) => x + 1); });
    return () => { on = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- the key holds every input
  return key ? ((done.get(key) as Done<K> | undefined) ?? null) : null;
}
/** The time the sums use. It only moves with new data, so a passing minute does not start them again. */
export const at = (s: Snapshot) => Date.parse(s.asOf);
export type Now = { state: "none" } | { state: "busy" } | { state: "blocked"; why: string[] } | { state: "ready"; r: Answer };
/** The one answer the whole app shows. */
export function useAnswer(): Now {
  const { s, m, now } = useApp(), stop = blockers(s, now), x = useWork("answer", m.squad.length && !stop.length ? { m, now: at(s) } : null);
  if (!m.squad.length) return { state: "none" }; if (stop.length) return { state: "blocked", why: stop }; if (!x) return { state: "busy" };
  if (x.error != null) return { state: "blocked", why: [x.error] }; return "blocked" in x.data ? { state: "blocked", why: x.data.blocked } : { state: "ready", r: x.data };
}
