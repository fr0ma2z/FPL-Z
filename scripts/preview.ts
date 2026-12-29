/** TEAMS=1,2 also saves those public teams, so their links load without pasting picks. Never commit team numbers. */
/** Packages the app as a page with a saved copy of live FPL data. Start the app first, then: npx tsx scripts/preview.ts <folder> */
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Snapshot } from "../src/lib/types";
async function main() {
  const out = process.argv[2], base = process.env.APP_URL ?? "http://localhost:3000"; if (!out) throw new Error("Give an output folder.");
  const get = async (p: string) => { const r = await fetch(base + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
  mkdirSync(out, { recursive: true });
  const s = (await get("/api/snapshot")) as Snapshot; if (s.sources.some((x) => x.stale)) throw new Error("The app's data is stale. Refresh it first.");
  const rows: [number, unknown][] = [], past: [number, unknown][] = []; let i = 0;
  await Promise.all(Array.from({ length: 5 }, async () => { while (i < s.players.length) { const p = s.players[i++], x = await get(`/api/player/${p.id}`); if (x.rows.length) rows.push([p.id, x.rows]); if (x.past) past.push([p.id, x.past]); } }));
  writeFileSync(join(out, "snapshot.json"), JSON.stringify(s)); writeFileSync(join(out, "history.json"), JSON.stringify(Object.fromEntries(rows)));
  writeFileSync(join(out, "past.json"), JSON.stringify(Object.fromEntries(past))); console.log(`Past seasons for ${past.length} players`);
  const teams: Record<string, unknown> = {}; for (const id of (process.env.TEAMS ?? "").split(",").filter(Boolean)) teams[id] = await get(`/api/entry/${id}`);
  writeFileSync(join(out, "teams.json"), JSON.stringify(teams));
  await build({ entryPoints: { app: "src/preview/main.tsx" }, bundle: true, minify: true, outdir: out, format: "iife", target: "es2022", jsx: "automatic", loader: { ".woff2": "dataurl" }, tsconfig: "tsconfig.json", define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_PREVIEW": '"1"' } });
  writeFileSync(join(out, "index.html"), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>FPL Z</title>
<meta name="claude:search" content="FPL Z, a Fantasy Premier League helper to test in the browser. Load a team, see transfer, captain and bench suggestions, compare players on expected points, xG and xGA for the next 1, 3 and 5 gameweeks, and plan ahead. Uses a saved copy of real FPL data.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="stylesheet" href="./app.css"></head>
<body><div id="root"><p style="padding:1rem">Loading players and fixtures</p></div><script src="./app.js"></script></body></html>
`);
  console.log(`${s.players.length} players, GW${s.nextGw}, data from ${s.asOf}`);
}
void main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
