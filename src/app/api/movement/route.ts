import { movement } from "@/server/db";
import { reply } from "@/server/route";
export const dynamic = "force-dynamic";
export const GET = () => reply(movement);
