import "server-only";
import { UpstreamError } from "./http";
/** `shared` lets the hosting network keep one copy for everybody for that many seconds, and hand out the last one while it fetches the next. Never use it for a person's team. */
export async function reply<T>(fn: () => Promise<T>, shared = 0): Promise<Response> {
  try { return Response.json(await fn(), { headers: { "cache-control": shared ? `public, max-age=0, s-maxage=${shared}, stale-while-revalidate=86400` : "private, no-store" } }); }
  catch (e) { const known = e instanceof UpstreamError; if (!known) console.error("route failed", e instanceof Error ? e.message : "unknown"); return Response.json({ error: known ? e.message : "Something went wrong on the server." }, { status: known && e.status === 404 ? 404 : known ? 502 : 500, headers: { "cache-control": "no-store" } }); }
}
export const bad = (error: string) => Response.json({ error }, { status: 400 });
export const modeOf = (r: Request) => new URL(r.url).searchParams.get("mode");
