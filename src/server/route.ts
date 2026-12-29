import "server-only";
import { UpstreamError } from "./http";
export async function reply<T>(fn: () => Promise<T>): Promise<Response> {
  try { return Response.json(await fn(), { headers: { "cache-control": "private, no-store" } }); }
  catch (e) { const known = e instanceof UpstreamError; if (!known) console.error("route failed", e instanceof Error ? e.message : "unknown"); return Response.json({ error: known ? e.message : "Something went wrong on the server." }, { status: known && e.status === 404 ? 404 : known ? 502 : 500 }); }
}
export const bad = (error: string) => Response.json({ error }, { status: 400 });
export const modeOf = (r: Request) => new URL(r.url).searchParams.get("mode");
