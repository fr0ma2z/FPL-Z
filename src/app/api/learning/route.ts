import { learning } from "@/server/fpl";
import { modeOf, reply } from "@/server/route";
export const dynamic = "force-dynamic";
/** The model's own check on itself, gameweek by gameweek. */
export const GET = (r: Request) => reply(() => learning(modeOf(r)), 300);
