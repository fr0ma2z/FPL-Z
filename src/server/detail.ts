import "server-only";
import { demoFiles } from "@/lib/demo-detail";
import { clubOf, detailOf, readFiles, type ClubDetail, type Detail, type Files, type WeekFiles } from "@/lib/detail";
import type { Snapshot } from "@/lib/types";
import { data } from "./fpl";
import { cached, getText, UpstreamError } from "./http";

/** The open match files. Set DETAIL_BASE_URL to "off" to run on FPL's own figures alone. */
const base = () => process.env.DETAIL_BASE_URL ?? "https://raw.githubusercontent.com/olbauday/FPL-Core-Insights/main/data/";
const HOUR = 3_600_000;
/** Three small files a gameweek. Settled gameweeks are kept for a day, the two newest for an hour, however many people look. */
async function load(s: Snapshot): Promise<Files & { missing: number }> {
  const want = s.events.filter((e) => e.finished || (e.id === s.currentGw && s.fixtures.some((f) => f.gw === e.id && f.finished))).map((e) => e.id), y = Number(s.season.slice(0, 4)), jobs = want.flatMap((gw) => (["matches", "playermatchstats", "shots"] as const).map((file) => ({ gw, file }))), text = new Map<string, string>(); let i = 0;
  await Promise.all(Array.from({ length: 9 }, async () => { while (i < jobs.length) { const { gw, file } = jobs[i++]; try { text.set(`${gw}${file}`, await getText(`${base()}${y}-${y + 1}/By%20Tournament/Premier%20League/GW${gw}/${file}.csv`, (gw < want.length - 1 ? 24 * HOUR : HOUR) / 1000)); } catch { /* a gameweek without all three files is left out below */ } } }));
  const weeks = want.flatMap((gw): WeekFiles[] => { const [matches, players, shots] = ["matches", "playermatchstats", "shots"].map((f) => text.get(`${gw}${f}`)); return matches && players && shots ? [{ gw, matches, players, shots }] : []; });
  if (!weeks.length) throw new UpstreamError("The match files could not be loaded.", null, false);
  return { ...readFiles(weeks, s.players, new Map(s.clubs.map((c) => [c.code, c.id]))), missing: want.filter((gw) => gw !== want.at(-1) && !weeks.some((w) => w.gw === gw)).length };
}
async function files(mode: string | null): Promise<{ s: Snapshot; f: Files | null }> {
  const { snapshot: s, history } = await data(mode);
  return { s, f: s.mode === "demo" ? demoFiles(s, history) : base() === "off" ? null : await cached(`detail:${s.season}`, (x) => (x.missing ? HOUR / 12 : HOUR), () => load(s)).then((x) => x.data, () => null) };
}
export async function playerDetail(mode: string | null, id: number): Promise<Detail | null> { const { s, f } = await files(mode), p = s.players.find((x) => x.id === id); return p ? detailOf(p, s.players, f) : null; }
export async function clubDetail(mode: string | null, id: number): Promise<ClubDetail | null> { const { f } = await files(mode); return f && clubOf(id, f); }
