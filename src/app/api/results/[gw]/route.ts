import { data } from "@/server/fpl";
import { bad, modeOf, reply } from "@/server/route";
export const dynamic = "force-dynamic";
/** Official points and minutes for a finished gameweek, used to review saved decisions. */
export async function GET(r: Request, c: { params: Promise<{ gw: string }> }) {
  const { gw } = await c.params; if (!/^\d{1,2}$/.test(gw)) return bad("Unknown gameweek.");
  return reply(async () => { const { snapshot, history } = await data(modeOf(r)); const e = snapshot.events.find((x) => x.id === Number(gw)); return { finished: !!e?.finished, final: !!e?.dataChecked, points: Object.fromEntries([...history].flatMap(([id, rows]) => { const h = rows.find((x) => x.gw === Number(gw)); return h ? [[id, { pts: h.pts, min: h.min }]] : []; })) }; }, 120);
}
