import { importEntry } from "@/server/fpl";
import { bad, reply } from "@/server/route";
export const dynamic = "force-dynamic";
export async function GET(_: Request, c: { params: Promise<{ id: string }> }) { const { id } = await c.params; return /^[1-9]\d{0,9}$/.test(id) ? reply(() => importEntry(Number(id))) : bad("An FPL team ID is a number."); }
