import { dbHealth } from "@/server/db";
export const dynamic = "force-dynamic";
export async function GET() { const database = await dbHealth(); return Response.json({ ok: database !== "error", app: "fpl-z", database, europe: process.env.API_FOOTBALL_KEY ? "key set" : "no key" }, { status: database === "error" ? 503 : 200 }); }
