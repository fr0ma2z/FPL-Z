import { data } from "@/server/fpl";
import { lastGws, windowAll } from "@/lib/window";
import { bad, modeOf, reply } from "@/server/route";
export const dynamic = "force-dynamic";
/** Totals for every player over the last n finished gameweeks. 0 means the season so far. */
export async function GET(r: Request) {
  const n = Number(new URL(r.url).searchParams.get("last") ?? 5); if (![0, 3, 5, 10].includes(n)) return bad("Choose 3, 5, 10 or 0 gameweeks.");
  return reply(async () => { const { snapshot: s, history } = await data(modeOf(r)), gws = lastGws(s.events.filter((e) => e.finished).map((e) => e.id), n); return { gws, players: windowAll(history, gws) }; }, 300);
}
