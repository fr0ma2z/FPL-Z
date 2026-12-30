import "server-only";
/** Shared upstream fetcher: one request per interval for all visitors, bounded retries, last good copy kept when a refresh fails. */
export class UpstreamError extends Error { constructor(message: string, readonly status: number | null, readonly retryable: boolean) { super(message); } }
export interface Cached<T> { data: T; retrievedAt: string; stale: boolean; error: string | null }
interface Entry { data: unknown; at: number; expires: number }
const g = globalThis as unknown as { __fplz?: { store: Map<string, Entry>; flight: Map<string, Promise<unknown>>; failed: Map<string, { until: number; error: string }> } };
const mem = (g.__fplz ??= { store: new Map(), flight: new Map(), failed: new Map() });
export const clearCache = () => { mem.store.clear(); mem.flight.clear(); mem.failed.clear(); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** `keep` stores the answer outside this server for that many seconds, so a new server does not ask the source again. */
export const getJson = (url: string, headers: Record<string, string> = {}, tries = 3, keep = 0): Promise<unknown> => ask(url, { accept: "application/json", ...headers }, tries, keep, (r) => r.json());
export const getText = (url: string, keep = 0): Promise<string> => ask(url, { accept: "text/plain" }, 3, keep, (r) => r.text());
async function ask<T>(url: string, headers: Record<string, string>, tries: number, keep: number, read: (r: Response) => Promise<T>): Promise<T> {
  for (let i = 1; ; i++) {
    let err: UpstreamError, wait = 400 * 2 ** (i - 1) + Math.random() * 300;
    try {
      const res = await fetch(url, { headers: { "user-agent": "FPL-Z/0.1 (private research)", ...headers }, redirect: "error", ...(keep ? { next: { revalidate: keep } } : { cache: "no-store" as const }), signal: AbortSignal.timeout(20_000) });
      if (res.ok) { try { return await read(res); } catch { err = new UpstreamError("The source returned a page that is not valid data.", res.status, false); } }
      else {
        const after = Number(res.headers.get("retry-after")); if (after > 0) wait = after * 1000;
        err = new UpstreamError(res.status === 401 || res.status === 403 ? `The source refused access (HTTP ${res.status}).` : res.status === 404 ? "Not found at the source." : `The source answered HTTP ${res.status}.`, res.status, res.status === 429 || res.status >= 500);
      }
    } catch (e) { err = new UpstreamError(e instanceof Error && e.name === "TimeoutError" ? "The source took too long to answer." : "The source could not be reached.", null, true); }
    // A long Retry-After is honoured by giving up now, never by asking sooner.
    if (!err.retryable || i >= tries || wait > 10_000) throw err;
    await sleep(wait);
  }
}
export async function cached<T>(key: string, ttlMs: number | ((data: T) => number), load: () => Promise<T>): Promise<Cached<T>> {
  const hit = mem.store.get(key), now = Date.now();
  const wrap = (e: Entry, stale: boolean, error: string | null): Cached<T> => ({ data: e.data as T, retrievedAt: new Date(e.at).toISOString(), stale, error });
  if (hit && hit.expires > now) return wrap(hit, false, null);
  const failed = mem.failed.get(key);
  if (failed && failed.until > now) { if (hit) return wrap(hit, true, failed.error); throw new UpstreamError(failed.error, null, false); }
  let p = mem.flight.get(key) as Promise<T> | undefined;
  if (!p) { p = load().finally(() => mem.flight.delete(key)); mem.flight.set(key, p); }
  try { const data = await p, e = { data, at: Date.now(), expires: Date.now() + (typeof ttlMs === "number" ? ttlMs : ttlMs(data)) }; mem.store.set(key, e); mem.failed.delete(key); return wrap(e, false, null); }
  catch (e) { const error = e instanceof Error ? e.message : "Unknown error"; mem.failed.set(key, { until: Date.now() + 30_000, error }); if (hit) return wrap(hit, true, error); throw e; }
}
