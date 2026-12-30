import { work, type Jobs, type Kind } from "./brain";
import type { Snapshot } from "./types";
let s: Snapshot | null = null;
/** The data is sent once and kept. Every later question is only the question. */
self.onmessage = (e: MessageEvent<{ id: number; snap?: Snapshot; kind: Kind; ask: Jobs[Kind]["ask"] }>) => {
  const { id, snap, kind, ask } = e.data; if (snap) s = snap;
  try { self.postMessage({ id, ok: work(s!, kind, ask as never) }); } catch (x) { self.postMessage({ id, no: x instanceof Error ? x.message : "The sum failed." }); }
};
