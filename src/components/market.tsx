"use client";
import { useEffect, useMemo, useState } from "react";
import type { Delta } from "@/lib/movement";
import { POSITIONS, POS_NAME, type Player } from "@/lib/types";
import { GROUPS, show, STAT, STATS, toCsv, type Group } from "@/lib/stats";
import { fixtureText, flagged, int, money, Name, pct, pt, Table } from "./bits";
import { useApp } from "./state";
const fold = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
type Col = { key: string; label: string; title?: string; get: (p: Player) => number | null; show: (p: Player) => string };
type View = "main" | "all" | Group;
const MAIN = ["cost", "xp1", "xp3", "xp5", "points", "xg", "xgc", "xa", "xgi", "form", "epNext", "ps", "owned", "minutes"];
export function Market() {
  const { s, club, m } = useApp(), g = s.nextGw ?? 0;
  const [q, setQ] = useState(""), [pos, setPos] = useState(0), [team, setTeam] = useState(0), [fit, setFit] = useState("all"), [max, setMax] = useState(""), [view, setView] = useState<View>("main"), [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: "xp1", dir: -1 }), [n, setN] = useState(50), [cmp, setCmp] = useState<number[]>([]);
  const [mv, setMv] = useState<{ available: boolean; players: Record<number, { h1: Delta | null; h6: Delta | null; h24: Delta | null }> } | null>(null);
  useEffect(() => { if (view !== "Transfers and price" || s.mode === "demo") return; let on = true; fetch("/api/movement").then((r) => (r.ok ? r.json() : null)).then((x) => { if (on) setMv(x); }, () => {}); return () => { on = false; }; }, [view, s.mode]);
  const cols = useMemo<Col[]>(() => {
    const dl = (h: "h1" | "h6" | "h24", label: string): Col => ({ key: h, label, title: "Net transfers since the saved copy nearest that time", get: (p) => { const x = mv?.players[p.id]?.[h]; return x ? x.in - x.out : null; }, show: (p) => { const x = mv?.players[p.id]?.[h]; return x ? `${int(x.in - x.out)} in ${x.minutes < 120 ? `${x.minutes}m` : `${Math.round(x.minutes / 60)}h`}` : "–"; } });
    const list = view === "main" ? MAIN.map((k) => STAT.get(k)!) : view === "all" ? STATS : [STAT.get("cost")!, ...STATS.filter((x) => x.group === view && x.key !== "cost")];
    return [...list.map((x) => ({ key: x.key, label: x.label, title: x.help, get: (p: Player) => x.get(p, s), show: (p: Player) => show(x, x.get(p, s)) })), ...(view === "Transfers and price" && mv?.available ? [dl("h1", "1 hour"), dl("h6", "6 hours"), dl("h24", "24 hours")] : [])];
  }, [view, s, mv]);
  const rows = useMemo(() => {
    const lim = Number(max) * 10, col = cols.find((c) => c.key === sort.key), v = new Map(s.players.map((p) => [p.id, sort.key === "name" ? null : (col ?? cols[1]).get(p)]));
    return s.players.filter((p) => (!q || fold(`${p.name} ${club(p.team).name} ${club(p.team).short}`).includes(fold(q.trim()))) && (!pos || p.pos === pos) && (!team || p.team === team) && (fit === "all" || (fit === "fit") === !flagged(p)) && (!lim || p.cost <= lim))
      .sort((a, b) => { if (sort.key === "name") return sort.dir * a.name.localeCompare(b.name); const x = v.get(a.id), y = v.get(b.id); if (x == null || y == null) return x == null ? (y == null ? a.id - b.id : 1) : -1; return sort.dir * (x - y) || a.id - b.id; });
  }, [s, q, pos, team, fit, max, sort, cols, club]);
  const by = (key: string) => setSort((x) => ({ key, dir: x.key === key ? (x.dir === 1 ? -1 : 1) : key === "name" ? 1 : -1 })), head = (key: string, label: string, title?: string) => <th scope="col" key={key} title={title} aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}><button type="button" className="sort" onClick={() => by(key)}>{label}</button></th>;
  const csv = () => { const u = URL.createObjectURL(new Blob([toCsv(rows, s)], { type: "text/csv" })), a = document.createElement("a"); a.href = u; a.download = `fpl-z-gw${g}.csv`; a.click(); URL.revokeObjectURL(u); };
  return <><h1>Players</h1>
    <div className="row end"><label>Search<input type="search" value={q} onChange={(e) => { setQ(e.target.value); setN(50); }} placeholder="Player or club" /></label>
      <label>Position<select value={pos} onChange={(e) => setPos(Number(e.target.value))}><option value={0}>All</option>{POSITIONS.map((p) => <option key={p} value={p}>{POS_NAME[p]}</option>)}</select></label>
      <label>Club<select value={team} onChange={(e) => setTeam(Number(e.target.value))}><option value={0}>All</option>{s.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Fitness<select value={fit} onChange={(e) => setFit(e.target.value)}><option value="all">All</option><option value="fit">No flag</option><option value="flag">Flagged</option></select></label>
      <label>Max price (£m)<input className="short" type="number" step="0.5" min="0" value={max} onChange={(e) => setMax(e.target.value)} /></label></div>
    <div className="row between"><label className="row small">Show<select value={view} onChange={(e) => { const v = e.target.value as View; setView(v); setSort({ key: v === "Transfers and price" ? "net" : v === "main" || v === "all" || v === "Expected points" ? "xp1" : STATS.find((x) => x.group === v)!.key, dir: -1 }); }}><option value="main">Key figures</option><option value="all">Everything</option>{GROUPS.map((x) => <option key={x}>{x}</option>)}</select></label><button type="button" onClick={csv}>Download as CSV</button><span className="muted" role="status">{int(rows.length)} players</span></div>
    {cmp.length > 0 && <Compare ids={cmp} clear={() => setCmp([])} />}
    {rows.length ? <Table tall label="Players" head={<>{head("name", "Player")}{cols.map((c) => head(c.key, c.label, c.title))}<th scope="col">Next</th><th scope="col">Compare</th></>}>{rows.slice(0, n).map((p) => <tr key={p.id}><th scope="row"><Name id={p.id} />{m.squad.some((o) => o.id === p.id) && <span className="tag">Yours</span>}</th>{cols.map((c) => <td key={c.key}>{c.show(p)}</td>)}<td>{fixtureText(s.fixtures, p.team, g, (i) => club(i).short)}</td><td><input type="checkbox" style={{ width: 20, minHeight: 20 }} aria-label={`Compare ${p.name}`} checked={cmp.includes(p.id)} disabled={!cmp.includes(p.id) && cmp.length >= 3} onChange={(e) => setCmp((x) => (e.target.checked ? [...x, p.id] : x.filter((i) => i !== p.id)))} /></td></tr>)}</Table> : <div className="panel"><p>No player matches these filters.</p><div><button type="button" onClick={() => { setQ(""); setPos(0); setTeam(0); setFit("all"); setMax(""); }}>Clear filters</button></div></div>}
    {rows.length > n && <div><button type="button" onClick={() => setN(n + 100)}>Show 100 more</button></div>}
    <p className="muted small">A dash means FPL has not published that figure. In and out count transfers made, not unique managers. Popularity never changes a forecast.{view === "Transfers and price" && !mv?.available ? " Hourly changes need saved snapshots, which are switched off." : ""}</p></>;
}
function Compare({ ids, clear }: { ids: number[]; clear: () => void }) {
  const { s, player, club } = useApp(), ps = ids.map((i) => player(i)!), f = (p: Player) => s.forecast.players[p.id].gws, sum = (p: Player, n: number) => s.forecast.gws.slice(0, n).reduce((a, g) => a + f(p)[g].xp, 0);
  const rows: [string, (p: Player) => string][] = [["Price", (p) => money(p.cost)], ["Next gameweek", (p) => pt(sum(p, 1))], ["Next 3", (p) => pt(sum(p, 3))], ["Next 5", (p) => pt(sum(p, 5))], ["Start chance", (p) => pct(f(p)[s.forecast.gws[0]].pStart)], ["Starts", (p) => int(p.starts)], ["Points", (p) => int(p.points)], ["xG", (p) => p.xg?.toFixed(2) ?? "–"], ["xGA", (p) => p.xgc?.toFixed(2) ?? "–"], ["xGI", (p) => p.xgi?.toFixed(2) ?? "–"], ["Owned", (p) => (p.owned == null ? "–" : `${p.owned}%`)], ...s.forecast.gws.slice(0, 4).map((g) => [`GW${g}`, (p: Player) => fixtureText(s.fixtures, p.team, g, (i) => club(i).short)] as [string, (p: Player) => string])];
  return <section className="panel"><div className="row between"><h2>Compare</h2><button type="button" onClick={clear}>Clear</button></div><Table label="Player comparison" head={<><th scope="col">Measure</th>{ps.map((p) => <th scope="col" key={p.id}>{p.name}</th>)}</>}>{rows.map(([k, g]) => <tr key={k}><th scope="row">{k}</th>{ps.map((p) => <td key={p.id}>{g(p)}</td>)}</tr>)}</Table></section>;
}
