import { data, pastSeasons } from "@/server/fpl";
import { availabilityTimeline } from "@/server/db";
import { bad, modeOf, reply } from "@/server/route";
export const dynamic = "force-dynamic";
export async function GET(r: Request, c: { params: Promise<{ id: string }> }) {
  const { id } = await c.params; if (!/^\d{1,6}$/.test(id)) return bad("Unknown player.");
  // Past seasons are extra: the profile still opens when FPL does not answer for them.
  return reply(async () => ({ past: modeOf(r) === "demo" ? [] : await pastSeasons(Number(id)).catch(() => null), rows: (await data(modeOf(r))).history.get(Number(id)) ?? [], timeline: modeOf(r) === "demo" ? null : await availabilityTimeline(Number(id)) }), 300);
}
