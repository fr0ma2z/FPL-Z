"use client";
import { useState, type CSSProperties } from "react";
import { leagueTable } from "@/lib/clubstats";
import type { ClubDetail, ClubKey, Shot, Side } from "@/lib/detail";
import { ems } from "@/lib/fit";
import { kit } from "@/lib/kits";
import { xpOver } from "@/lib/stats";
import { Fx, gamesOf, Jersey, money, pct, plural, pt, Row, Seg, Table, Trio } from "./bits";
import { goalsFrom, HeatMap, nth, Places, Source, useClubDetail, Wait, Ways } from "./detail";
import { nav } from "./nav";
import { Sheet, Title } from "./shell";
import { useApp } from "./state";

const RATE: Record<ClubKey, [made: string, met: string, dp: number]> = { xg: ["xG", "xGA", 2], shots: ["Shots", "Shots against", 1], big: ["Big chances", "Big chances against", 1], box: ["Touches in the box", "Touches allowed in the box", 1], set: ["xG from set pieces", "xGA from set pieces", 2], ball: ["Possession, %", "", 0] };
type Tab = "main" | "made" | "met";
/** Where a club stands, in a few words. */
export function useStanding() { const { s } = useApp(), table = leagueTable(s); return (id: number) => { const k = s.clubStats[id]; return `${nth(table.indexOf(id) + 1)} in the league, ${plural(k.w * 3 + k.d, "point")}`; }; }
/** A club's file: its next matches, how it attacks and what it gives away. */
export function ClubSheet({ id }: { id: number }) {
  const { s, club } = useApp(), c = club(id), k = s.clubStats[id], standing = useStanding(), [tab, setTab] = useState<Tab>("main"), d = useClubDetail(id, tab !== "main");
  return <Sheet tall turf cap={<><div className="who" style={{ "--len": ems(c.name, -0.04) } as CSSProperties}><Jersey k={kit(c.short)} text={kit(c.short) ? undefined : c.short} /><div><Title>{c.name}</Title><p className="two">{standing(id)}</p></div></div><Trio items={[["Scored", k.gf], ["Conceded", k.ga], ["Clean sheets", k.cs]]} /></>}>
    <Seg label="Club file" value={tab} options={[["main", "Profile"], ["made", "Attack"], ["met", "Defence"]]} onChange={setTab} />
    {tab === "main" ? <Main id={id} /> : !d || d === "failed" ? <Wait d={d} /> : <Half key={tab} id={id} d={d} side={d[tab]} met={tab === "met"} />}</Sheet>;
}
function Main({ id }: { id: number }) {
  const { s, xp } = useApp(), gws = s.forecast.gws, k = s.clubStats[id], men = s.players.filter((p) => p.team === id && p.eligible).map((p) => ({ p, x: xpOver(s, p.id, 5) ?? 0 })).sort((a, b) => b.x - a.x).slice(0, 8);
  const rows = gws.flatMap((g) => { const all = gamesOf(s.fixtures, id, g); return all.length ? all.map((f) => { const m = s.forecast.matches[f.id], home = f.home === id; return { g, key: f.id, us: m ? (home ? m.lh : m.la) : null, them: m ? (home ? m.la : m.lh) : null }; }) : [{ g, key: -g, us: null, them: null }]; });
  return <><h2>Next {plural(gws.length, "gameweek")}</h2><Table fit label="Next matches" head={<><th scope="col">Match</th><th scope="col">For</th><th scope="col">Against</th><th scope="col">Clean sheet</th></>}>{rows.map((r) => <tr key={r.key}><th scope="row"><span className="two">{r.g}</span> <Fx team={id} gw={r.g} /></th><td>{pt(r.us)}</td><td>{pt(r.them)}</td><td><b>{r.them == null ? "–" : pct(Math.exp(-r.them))}</b></td></tr>)}</Table><p className="two small">Goals the forecast expects for and against, and the chance of a clean sheet.</p>
    {k.form && <><h2>Last {plural(k.form.length, "match", "matches")}</h2><p><span role="img" aria-label={[...k.form].join(", ")}>{[...k.form].map((x, i) => <span key={i} className={`res ${x}`} aria-hidden="true">{x}</span>)}</span></p></>}
    <h2>Players to look at</h2><p className="two small">Most points expected over the next {gws.length} gameweeks.</p><ul>{men.map(({ p, x }) => <li key={p.id}><Row id={p.id} className="tall" sub={`${money(p.cost)}, ${pt(xp(p.id))} in GW${gws[0]}`} go={() => nav({ player: p.id, sheet: null })}><b className="num">{pt(x)}</b></Row></li>)}</ul></>;
}
function Half({ id, d, side, met }: { id: number; d: ClubDetail; side: Side; met: boolean }) {
  const { s, player } = useApp(), list = side.shots, goals = list.filter((x) => x.end === "goal").length, k = s.clubStats[id], keys: ClubKey[] = met ? ["xg", "shots", "big", "box", "set"] : ["xg", "shots", "big", "box", "set", "ball"];
  const most = (near: Shot[]) => { const n = new Map<number, number>(); for (const x of near) if (x.who) n.set(x.who, (n.get(x.who) ?? 0) + 1); const [who, c] = [...n].sort((a, b) => b[1] - a[1])[0] ?? []; return who ? `. Most by ${player(who).name}, ${c}` : ""; };
  return <><HeatMap shots={list} title={met ? `${goals} conceded from ${plural(list.length, "shot")}` : goalsFrom(goals, list.length)} sub={`GW${d.weeks[0]} to GW${d.weeks[1]}. Touch a place to count its shots.`} more={met ? undefined : most} />{k.played > d.games ? <p className="two small">{k.played - d.games === 1 ? "The newest match is" : `${k.played - d.games} matches are`} not on the map yet.</p> : (met ? k.ga : k.gf) > goals && <p className="two small">Own goals are not on the map.</p>}
    <h2>Per match</h2><p className="two small">Among the {d.of} clubs. A full line is the {met ? "safest defence" : "best"}.</p><Places of={d.of} rows={keys.map((x) => [RATE[x][met ? 1 : 0], side.rates[x], RATE[x][2]])} />
    {list.length > 0 && <><h2>{met ? "How it concedes" : "How it scores"}</h2><Ways shots={list} label={met ? "How it concedes" : "How it scores"} /></>}<Source d={d} /></>;
}
