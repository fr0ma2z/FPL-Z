"use client";
import { useEffect, useMemo, useState } from "react";
import { leagueTable } from "@/lib/clubstats";
import { COMP_LABEL, type EuroData } from "@/lib/europe";
import type { Delta } from "@/lib/movement";
import { saveFile } from "@/lib/save";
import { GROUPS, show, STAT, STATS, toCsv, type Group } from "@/lib/stats";
import { POSITIONS, POS_NAME, type Player } from "@/lib/types";
import { lastGws, span } from "@/lib/window";
import { flagged, fold, int, plural, Table, Warn } from "./bits";
import { nav } from "./nav";
import { Act, Icon, Sheet, Title } from "./shell";
import { useApp } from "./state";

const dash = "–";
/** League table with expected goals, which FPL does not publish for clubs. */
export function Clubs() {
  const { s, club } = useApp(), rows = leagueTable(s).map((id) => ({ c: club(id), k: s.clubStats[id] })), per = (x: number, n: number) => (n ? (x / n).toFixed(2) : dash);
  return <Sheet tall wide cap={<><Title>Club table</Title><p className="two">{plural(s.learned.matches, "match", "matches")} this season. Tap a club to open it.</p></>}>
    <Table label="Premier League results and expected goals" head={<><th scope="col">Club</th>{["Pts", "Played", "W", "D", "L", "Goals", "Against", "xG", "xGA", "xG a match", "xGA a match", "Clean sheets", "Last five"].map((x) => <th scope="col" key={x}>{x}</th>)}</>}>{rows.map(({ c, k }, i) => <tr key={c.id}><th scope="row"><button type="button" onClick={() => nav({ sheet: `club-${c.id}` })} style={{ minHeight: 28 }}><span className="two num">{i + 1}</span> {c.name}</button></th><td><b>{k.w * 3 + k.d}</b></td><td>{k.played}</td><td>{k.w}</td><td>{k.d}</td><td>{k.l}</td><td>{k.gf}</td><td>{k.ga}</td><td>{k.xg.toFixed(1)}</td><td>{k.xga.toFixed(1)}</td><td>{per(k.xg, k.played)}</td><td>{per(k.xga, k.played)}</td><td>{k.cs}</td><td>{[...k.form].join(" ")}</td></tr>)}</Table>
    <p className="two small">Last five runs oldest to newest. Deducted points are not applied. A club&apos;s xG adds up its players&apos; xG, so shots by players who have since left are missing.</p><Europe /></Sheet>;
}
function Europe() {
  const { mode, time } = useApp(), [d, setD] = useState<EuroData | { available: false; reason: string } | null>(null);
  useEffect(() => { let on = true; fetch(`/api/europe?mode=${mode}`).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; }).then((x) => { if (on) setD(x); }, () => { if (on) setD({ available: false, reason: "European and cup matches did not load." }); }); return () => { on = false; }; }, [mode]);
  if (!d) return null; if (!d.available) return <p className="two small">{d.reason}</p>;
  return <><h2>Europe and cups</h2><p className="two small">Results from API-Football, {time(d.retrievedAt)}. These matches never earn FPL points and are not part of the forecast. {[...new Set(d.notes)].join(" ")}</p><div>{d.clubs.map((c) => <details className="fold" key={c.comp + c.providerId}><summary>{c.name}, {COMP_LABEL[c.comp]}</summary><div><Table label={`${c.name} ${COMP_LABEL[c.comp]} matches`} head={<><th scope="col">Match</th><th scope="col">Stage</th><th scope="col">When</th><th scope="col">Score</th></>}>{c.matches.map((x) => <tr key={x.id}><th scope="row">{x.opp} {x.venue}</th><td>{x.stage}</td><td>{x.state === "postponed" ? "Postponed" : time(x.date)}</td><td>{x.state === "played" ? `${x.gf} to ${x.ga}` : dash}</td></tr>)}</Table></div></details>)}</div></>;
}

type View = "main" | Group;
const MAIN = ["cost", "points", "xp1", "xp3", "xp5", "xg", "xa", "xgi", "xgc", "form", "epNext", "ps", "owned", "minutes"];
interface Col { key: string; label: string; title?: string; get: (p: Player) => number | null; text: (p: Player) => string }
interface Moves { available: boolean; players: Record<number, Record<"h1" | "h6" | "h24", Delta | null>> }
/** Every figure FPL publishes, in one table that can be sorted and downloaded. */
export function Stats() {
  const { s, club, filter, setFilter } = useApp(), [q, setQ] = useState(""), [view, setView] = useState<View>("main"), [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: "points", dir: -1 }), [n, setN] = useState(40), [mv, setMv] = useState<Moves | null>(null), pos = filter.pos, team = filter.team;
  useEffect(() => { if (view !== "Transfers and price" || s.mode === "demo") return; let on = true; fetch("/api/movement").then((r) => (r.ok ? r.json() : null)).then((x) => { if (on) setMv(x); }, () => {}); return () => { on = false; }; }, [view, s.mode]);
  const cols = useMemo<Col[]>(() => {
    const change = (h: "h1" | "h6" | "h24", label: string): Col => { const of = (p: Player) => { const x = mv?.players[p.id]?.[h]; return x ? x.in - x.out : null; }; return { key: h, label, title: "Net transfers since the saved copy nearest that time", get: of, text: (p) => int(of(p)) }; };
    const list = view === "main" ? MAIN.map((k) => STAT.get(k)!) : STATS.filter((x) => x.group === view);
    return [...list.map((x) => ({ key: x.key, label: x.label, title: x.help, get: (p: Player) => x.get(p, s), text: (p: Player) => show(x, x.get(p, s)) })), ...(view === "Transfers and price" && mv?.available ? [change("h1", "1 hour"), change("h6", "6 hours"), change("h24", "24 hours")] : [])];
  }, [view, s, mv]);
  const rows = useMemo(() => {
    const f = fold(q.trim()), col = cols.find((c) => c.key === sort.key) ?? cols[0], v = new Map(s.players.map((p) => [p.id, col.get(p)]));
    return s.players.filter((p) => (!f || fold(`${p.name} ${p.full ?? ""} ${club(p.team).name} ${club(p.team).short}`).includes(f)) && (!pos || p.pos === pos) && (!team || p.team === team)).sort((a, b) => { if (sort.key === "name") return sort.dir * a.name.localeCompare(b.name); const x = v.get(a.id), y = v.get(b.id); if (x == null || y == null) return x == null ? (y == null ? a.id - b.id : 1) : -1; return sort.dir * (x - y) || a.id - b.id; });
  }, [s, q, pos, team, sort, cols, club]);
  const by = (key: string) => setSort((x) => ({ key, dir: x.key === key ? (x.dir === 1 ? -1 : 1) : key === "name" ? 1 : -1 })), head = (key: string, label: string, title?: string) => <th scope="col" key={key} title={title} aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}><button type="button" className="sort" onClick={() => by(key)}>{label}</button></th>;
  return <Sheet tall wide act={<Act sub={`${int(rows.length)} players, every figure`} onClick={() => void saveFile(`fpl-z-gw${s.nextGw ?? ""}.csv`, "text/csv", toCsv(rows, s))}>Download as CSV</Act>} cap={<><Title>Every FPL stat</Title><p className="two">{span(lastGws(s.events.filter((e) => e.finished).map((e) => e.id), 0))}, season so far</p><label className="field" style={{ marginTop: 6 }}><Icon name="market" /><span className="sr">Search</span><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setN(40); }} placeholder="Player or club" autoComplete="off" autoCorrect="off" spellCheck={false} /></label></>}>
    <div className="form three"><label>Show<select className="box" value={view} onChange={(e) => { const v = e.target.value as View; setView(v); setSort({ key: v === "main" ? "points" : STATS.find((x) => x.group === v)!.key, dir: -1 }); }}><option value="main">Key figures</option>{GROUPS.map((x) => <option key={x}>{x}</option>)}</select></label><label>Position<select className="box" value={pos} onChange={(e) => setFilter({ pos: Number(e.target.value) as typeof pos })}><option value={0}>All</option>{POSITIONS.map((x) => <option key={x} value={x}>{POS_NAME[x]}</option>)}</select></label><label>Club<select className="box" value={team} onChange={(e) => setFilter({ team: Number(e.target.value) })}><option value={0}>All</option>{s.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
    {rows.length ? <Table tall label="Players" head={<>{head("name", "Player")}{cols.map((c) => head(c.key, c.label, c.title))}</>}>{rows.slice(0, n).map((p) => <tr key={p.id}><th scope="row"><button type="button" onClick={() => nav({ player: p.id })} style={{ minHeight: 28 }}>{p.name} <span className="two small">{club(p.team).short}</span></button>{flagged(p) && <> <Warn p={p} /></>}</th>{cols.map((c) => <td key={c.key}>{c.text(p)}</td>)}</tr>)}</Table> : <p className="two">No player matches.</p>}
    {rows.length > n && <button type="button" className="quiet" onClick={() => setN(n + 100)}>Show 100 more of {int(rows.length)}</button>}
    <p className="two small">A dash means FPL has not published that figure. xPts are the points FPL Z expects. How many people buy a player never changes a forecast.</p></Sheet>;
}
