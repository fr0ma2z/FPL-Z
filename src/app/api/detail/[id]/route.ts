import { detail } from "@/server/detail";
import { bad, modeOf, reply } from "@/server/route";
export const dynamic = "force-dynamic";
export async function GET(r: Request, c: { params: Promise<{ id: string }> }) {
  const { id } = await c.params; if (!/^\d{1,6}$/.test(id)) return bad("Unknown player.");
  return reply(() => detail(modeOf(r), Number(id)), 600);
}
