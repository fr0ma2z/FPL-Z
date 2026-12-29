import { europe } from "@/server/europe";
import { modeOf, reply } from "@/server/route";
export const dynamic = "force-dynamic";
export const GET = (r: Request) => reply(() => (modeOf(r) === "demo" ? Promise.resolve({ available: false as const, reason: "The demo has no European matches." }) : europe()));
