import "server-only";
import { fetchEurope, readPages, type EuroData } from "@/lib/europe";
import { cached, getJson, UpstreamError } from "./http";
import { liveData } from "./fpl";
export async function europe(): Promise<EuroData | { available: false; reason: string }> {
  const key = process.env.API_FOOTBALL_KEY; if (!key) return { available: false, reason: "No European data key is set. FPL Z does not know who played midweek, and does not assume anyone rested." };
  const { snapshot } = await liveData(), season = Number(snapshot.season.slice(0, 4));
  const base = process.env.API_FOOTBALL_BASE_URL ?? "https://v3.football.api-sports.io/";
  const r = await cached(`europe:${season}`, 6 * 3_600_000, async () => { try { return await fetchEurope(season, (route, params) => readPages((page) => getJson(`${base}${route}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), ...(page > 1 ? { page: String(page) } : {}) })}`, { "x-apisports-key": key })), Date.now()); } catch (e) { throw e instanceof UpstreamError ? e : new UpstreamError(e instanceof Error && !("issues" in e) ? e.message : "The European data provider changed its format.", null, false); } });
  return { ...r.data, notes: r.stale ? [`Showing an earlier copy: ${r.error}`, ...r.data.notes] : r.data.notes };
}
