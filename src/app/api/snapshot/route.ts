import { data } from "@/server/fpl";
import { modeOf, reply } from "@/server/route";
export const dynamic = "force-dynamic";
export const GET = (r: Request) => reply(async () => (await data(modeOf(r))).snapshot, 60);
