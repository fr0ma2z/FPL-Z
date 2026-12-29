import { createRoot } from "react-dom/client";
import { App } from "@/components/app";
import type { HistRow, Snapshot } from "@/lib/types";
import "@/app/globals.css";
/** Answers the app's own API calls from the files saved beside the page. Nothing leaves the browser. */
const get = window.fetch.bind(window), json = (x: unknown, status = 200) => Response.json(x, { status });
let snap: Promise<Snapshot> | null = null, hist: Promise<Record<string, HistRow[]>> | null = null;
const file = async <T,>(n: string): Promise<T> => { const r = await get(n); if (!r.ok) throw new Error(`${n} did not load.`); return r.json() as Promise<T>; };
const snapshot = () => (snap ??= file<Snapshot>("./snapshot.json").catch((e) => { snap = null; throw e; })), history = () => (hist ??= file<Record<string, HistRow[]>>("./history.json").catch((e) => { hist = null; throw e; }));
window.fetch = async (input, init) => {
  const u = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url, p = u.split("?")[0]; if (!p.startsWith("/api/")) return get(input, init);
  try {
    if (p === "/api/snapshot") return json(await snapshot());
    if (p.startsWith("/api/player/")) return json({ rows: (await history())[p.split("/")[3]] ?? [], timeline: null });
    if (p.startsWith("/api/results/")) { const g = Number(p.split("/")[3]), e = (await snapshot()).events.find((x) => x.id === g), h = await history(); return json({ finished: !!e?.finished, final: !!e?.dataChecked, points: Object.fromEntries(Object.entries(h).flatMap(([id, r]) => { const x = r.find((y) => y.gw === g); return x ? [[id, { pts: x.pts, min: x.min }]] : []; })) }); }
    if (p.startsWith("/api/entry/")) { const x = (await file<Record<string, unknown>>("./teams.json"))[p.split("/")[3]]; return x ? json(x) : json({ error: "This team is not saved in the test copy." }, 404); }
    if (p === "/api/movement") return json({ available: false });
    if (p === "/api/europe") return json({ available: false, reason: "European and cup matches need a data key that has not been added yet." });
  } catch (e) { return json({ error: e instanceof Error ? e.message : "The saved data did not load." }, 502); }
  return json({ error: "Not available on this test page." }, 404);
};
createRoot(document.getElementById("root")!).render(<App />);
