"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { GROUPS, show, STATS, xpOver } from "@/lib/stats";
import { leagueTable } from "@/lib/clubstats";
import { POS_NAME, type HistRow, type PastSeason, type ProjParts } from "@/lib/types";
import { lastGws, span, totals } from "@/lib/window";
import { fixtureText, flagged, Fx, int, money, pct, plural, pt, Seg, Shirt, Status, Table } from "./bits";
import { useApp } from "./state";
const PART: Record<keyof ProjParts, string> = { app: "Playing time", goals: "Goals", assists: "Assists", cs: "Clean sheet", gc: "Goals conceded", saves: "Saves", dc: "Def. contributions", bonus: "Bonus", cards: "Cards" };
const POS = { 1: "Goalkeeper", 2: "Defender", 3: "Midfielder", 4: "Forward" };
interface File { rows: HistRow[]; past: PastSeason[] | null; timeline: { at: string; status: string; chance: number | null; news: string }[] | null }
type Tab = "main" | "matches" | "past" | "all";
/** A player's full file. Everything in it is FPL's own data, except the expected points. */
export function PlayerSheet({ id, close }: { id: number; close: () => void }) {
  const { s, mode, m, setM, player, club, now } = useApp(), ref = useRef<HTMLDialogElement>(null), p = player(id), [d, setD] = useState<File | null>(null), [err, setErr] = useState(false), [tab, setTab] = useState<Tab>("main");
  useEffect(() => { const x = ref.current; if (x && !x.open) x.showModal(); }, []);
  useEffect(() => { let on = true; fetch(`/api/player/${id}?mode=${mode}`).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((x) => { if (on) setD(x); }, () => { if (on) setErr(true); }); return () => { on = false; }; }, [id, mode]);
  if (!p) return null;
  const c = club(p.team), age = p.born ? Math.floor((now - Date.parse(p.born)) / 31_556_952_000) : null, since = p.joined ? new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(new Date(p.joined)) : null, mine = m.squad.some((o) => o.id === id);
  const jobs = [p.pens === 1 ? "First on penalties" : p.pens === 2 ? "Second on penalties" : "", p.corners === 1 ? "First on corners" : "", p.freeKicks === 1 ? "First on free kicks" : ""].filter(Boolean);
  const toggle = (k: "watch" | "excludes") => setM((x) => ({ ...x, [k]: x[k].includes(id) ? x[k].filter((i) => i !== id) : [...x[k], id] }));
  return <dialog ref={ref} onClose={() => setTimeout(close, 230)} aria-labelledby="player-name" closedby="any">
    <div className="sheet-head"><Shirt id={id} /><div className="who-text"><h1 id="player-name">{p.name}</h1><p className="muted small">{c.name}, {POS[p.pos]}{mine ? ", in your team" : ""}</p></div><form method="dialog"><button autoFocus className="shut" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg></button></form></div>
    <div className="sheet"><Seg label="Player file" value={tab} options={[["main", "Profile"], ["matches", "Matches"], ["past", "Seasons"], ["all", "All stats"]]} onChange={setTab} />
      {tab === "main" ? <>
        {flagged(p) && <div className="note warn"><Status p={p} /> {p.news || "FPL gives no detail."}</div>}
        <dl className="tiles wide"><div><dt>Price</dt><dd>{money(p.cost)}</dd></div><div><dt>Points this season</dt><dd>{int(p.points)}</dd></div><div><dt>Owned by</dt><dd>{p.owned == null ? "–" : `${p.owned}%`}</dd></div></dl>
        <section className="stack"><h2>Next {s.forecast.gws.length} fixtures</h2><div className="next">{s.forecast.gws.map((g) => <div key={g}><span className="muted small">GW{g}</span><Fx team={p.team} gw={g} /><b className="num">{pt(s.forecast.players[id]?.gws[g].xp)}</b></div>)}</div><p className="muted small">Numbers are expected points, {pt(xpOver(s, id, 5))} in total. FPL gives {pt(p.epNext)} for Gameweek {s.nextGw}.</p></section>
        <Recent id={id} d={d} err={err} />
        <section className="stack"><h2>Bio</h2><dl className="facts text">{p.full && p.full !== p.name && <div><dt>Full name</dt><dd>{p.full}</dd></div>}{age != null && <div><dt>Age</dt><dd>{age}</dd></div>}{since && <div><dt>At {c.name} since</dt><dd>{since}</dd></div>}<div><dt>Position in FPL</dt><dd>{POS[p.pos]}</dd></div>{p.costStart != null && <div><dt>Price this season</dt><dd>{money(p.cost - p.costStart)} to {money(p.cost)}</dd></div>}{jobs.length > 0 && <div><dt>Set pieces</dt><dd>{jobs.join(", ")}</dd></div>}</dl></section>
        <ClubFacts team={p.team} />
        <div className="row"><button type="button" aria-pressed={m.watch.includes(id)} onClick={() => toggle("watch")}>{m.watch.includes(id) ? "Stop watching" : "Watch"}</button><button type="button" aria-pressed={m.excludes.includes(id)} onClick={() => toggle("excludes")}>{m.excludes.includes(id) ? "Allow in suggestions" : "Never suggest"}</button></div></>
      : tab === "matches" ? <Matches id={id} d={d} err={err} /> : tab === "past" ? <Seasons id={id} d={d} err={err} /> : <All id={id} />}
    </div></dialog>;
}
const Wait = ({ err }: { err: boolean }) => (err ? <p className="note err">Match history could not be loaded. Close and try again.</p> : <div className="skeleton" role="status"><span className="sr">Loading match history</span></div>);
/** Form over a period the person picks, with the gameweeks spelled out. */
function Recent({ id, d, err }: { id: number; d: File | null; err: boolean }) {
  const { s, player } = useApp(), [n, setN] = useState(5), p = player(id)!; if (!d) return <Wait err={err} />;
  const live = s.currentGw != null && !s.events.find((e) => e.id === s.currentGw)?.finished && d.rows.some((r) => r.gw === s.currentGw), gws = lastGws([...s.events.filter((e) => e.finished).map((e) => e.id), ...(live ? [s.currentGw!] : [])], n), t = totals(d.rows, gws), rows = gws.map((g) => d.rows.find((r) => r.gw === g) ?? null), top = Math.max(6, ...rows.map((r) => r?.pts ?? 0)), back = p.pos <= 2;
  const cells: [string, string][] = [["Points", String(t.pts)], ["Starts", `${t.starts} of ${t.games}`], ["Minutes", int(t.min)], ...((p.pos === 1 ? [["Saves", String(t.saves)]] : [["Goals", String(t.g)], ["Assists", String(t.a)], ["xG", t.xg.toFixed(2)], ["xA", t.xa.toFixed(2)]]) as [string, string][]), ...((back ? [["Clean sheets", String(t.cs)], ["xGA", t.xgc.toFixed(2)]] : []) as [string, string][]), ...((p.pos > 1 ? [["Def. contributions", String(t.dc)]] : []) as [string, string][]), ["Bonus", String(t.bonus)]];
  return <section className="stack"><h2>Form</h2><Seg label="Period" value={n} options={[[3, "Last 3"], [5, "Last 5"], [10, "Last 10"], [0, "Season"]]} onChange={setN} /><p className="period">{span(gws)}</p>
    <div className="cols" role="img" aria-label={`Points by gameweek: ${gws.map((g, i) => `${g}, ${rows[i]?.pts ?? 0}`).join("; ")}`}>{gws.map((g, i) => { const v = rows[i]?.pts ?? 0; return <span key={g}>{gws.length <= 10 && <b className="num">{rows[i]?.min ? v : "–"}</b>}<i style={{ height: `${Math.max(3, (Math.max(0, v) / top) * 72)}px` }} />{(gws.length <= 10 || g % 2 === 1) && <em>{g}</em>}</span>; })}</div><p className="muted small">Points in each gameweek. A dash means no minutes.{live ? ` Gameweek ${s.currentGw} bonus points are not final.` : ""}</p>
    <dl className="facts">{cells.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>;
}
function ClubFacts({ team }: { team: number }) {
  const { s, club } = useApp(), k = s.clubStats[team], place = leagueTable(s).findIndex((x) => x === team) + 1; if (!k?.played) return null;
  return <section className="stack"><h2>{club(team).name}</h2><p className="period">Season so far, {plural(k.played, "match", "matches")}</p><dl className="facts"><div><dt>League place</dt><dd>{place} of {s.clubs.length}</dd></div><div><dt>Won, drawn, lost</dt><dd>{k.w}, {k.d}, {k.l}</dd></div><div><dt>Goals</dt><dd>{k.gf} for, {k.ga} against</dd></div><div><dt>xG a match</dt><dd>{(k.xg / k.played).toFixed(2)}</dd></div><div><dt>xGA a match</dt><dd>{(k.xga / k.played).toFixed(2)}</dd></div><div><dt>Clean sheets</dt><dd>{k.cs}</dd></div></dl><p className="results"><span className="muted small">Last five</span>{[...k.form].map((x, i) => <span key={i} className={`res ${x}`}>{x}</span>)}</p></section>;
}
function Matches({ id, d, err }: { id: number; d: File | null; err: boolean }) {
  const { s, player, club } = useApp(), p = player(id)!, rows = useMemo(() => [...(d?.rows ?? [])].sort((a, b) => b.gw - a.gw), [d]); if (!d) return <Wait err={err} />; if (!rows.length) return <p>No matches yet this season.</p>;
  return <section className="stack"><h2>Match by match</h2><p className="period">{span(lastGws(rows.map((r) => r.gw), 0))}, newest first</p><Table label="Match by match" head={<><th scope="col">Match</th>{["Pts", "Min", "G", "A", "xG", "xA", ...(p.pos <= 2 ? ["CS", "xGA"] : []), ...(p.pos === 1 ? ["Saves"] : ["DC"]), "Bonus"].map((x) => <th scope="col" key={x}>{x}</th>)}</>}>{rows.map((r) => <tr key={r.gw}><th scope="row"><span className="match"><span className="muted small">GW{r.gw}</span>{s.fixtures.some((f) => f.gw === r.gw && (f.home === p.team || f.away === p.team)) ? <Fx team={p.team} gw={r.gw} /> : fixtureText(s.fixtures, p.team, r.gw, (i) => club(i).short)}</span></th><td><b>{r.pts}</b></td><td>{r.min || "–"}</td><td>{r.g}</td><td>{r.a}</td><td>{r.xg.toFixed(2)}</td><td>{r.xa.toFixed(2)}</td>{p.pos <= 2 && <><td>{r.cs}</td><td>{r.xgc.toFixed(2)}</td></>}<td>{p.pos === 1 ? r.saves : r.dc}</td><td>{r.bonus}</td></tr>)}</Table><p className="muted small">DC is defensive contributions. Fixtures show the current club&apos;s matches.</p></section>;
}
function Seasons({ id, d, err }: { id: number; d: File | null; err: boolean }) {
  const { s, player } = useApp(), p = player(id)!; if (!d) return <Wait err={err} />; const f = (x: number | null) => (x == null ? "–" : x.toFixed(1));
  return <section className="stack"><h2>Season by season</h2><Table label="Season by season" head={<><th scope="col">Season</th>{["Pts", "Min", "Starts", "G", "A", "xG", "xA", "CS", "Bonus", "Price"].map((x) => <th scope="col" key={x}>{x}</th>)}</>}><tr><th scope="row">{s.season}<span className="muted small"> so far</span></th><td><b>{int(p.points)}</b></td><td>{int(p.minutes)}</td><td>{int(p.starts)}</td><td>{int(p.goals)}</td><td>{int(p.assists)}</td><td>{f(p.xg)}</td><td>{f(p.xa)}</td><td>{int(p.cs)}</td><td>{int(p.bonus)}</td><td>{money(p.cost)}</td></tr>{(d.past ?? []).map((x) => <tr key={x.season}><th scope="row">{x.season}</th><td><b>{x.pts}</b></td><td>{int(x.min)}</td><td>{int(x.starts)}</td><td>{x.g}</td><td>{x.a}</td><td>{f(x.xg)}</td><td>{f(x.xa)}</td><td>{x.cs}</td><td>{x.bonus}</td><td>{money(x.to)}</td></tr>)}</Table>
    <p className="muted small">{d.past == null ? "FPL did not send past seasons. Close and try again." : !d.past.length ? "FPL has no earlier Premier League seasons for this player." : "Premier League seasons in FPL. The price is from the end of each season. A dash means FPL did not record it then."}</p></section>;
}
function All({ id }: { id: number }) {
  const { s, player } = useApp(), p = player(id)!, g = s.forecast.gws[0], next = s.forecast.players[id]?.gws[g], parts = next ? (Object.entries(next.parts) as [keyof ProjParts, number][]).filter(([, v]) => Math.abs(v) >= 0.02) : [], big = Math.max(1, ...parts.map(([, v]) => Math.abs(v))), played = lastGws(s.events.filter((e) => e.finished).map((e) => e.id), 0);
  return <section className="stack"><h2>Every FPL figure</h2><p className="period">Season so far, {span(played)}, unless the label says otherwise</p>{GROUPS.map((gr) => <details key={gr} className="more" open={gr === "Points and value"}><summary>{gr}</summary><dl className="facts">{STATS.filter((x) => x.group === gr).map((x) => <div key={x.key} title={x.help}><dt>{x.label}</dt><dd>{show(x, x.get(p, s))}</dd></div>)}</dl></details>)}
    {next && <details className="more"><summary>How the Gameweek {g} forecast adds up</summary><div className="stack"><div className="bars">{parts.map(([k, v]) => <div key={k} className={`bar${v < 0 ? " neg" : ""}`}><span>{PART[k]}</span><i style={{ width: `${(Math.abs(v) / big) * 100}%` }} /><span>{v.toFixed(1)}</span></div>)}</div><p className="muted small">{pt(next.xp)} expected points. {pct(next.pStart)} chance of starting, {Math.round(next.xMin)} minutes expected.{s.forecast.players[id].assumptions.map((x) => ` ${x}.`)}</p></div></details>}<p className="muted small">{POS_NAME[p.pos]} figures come straight from FPL. A dash means FPL has not published it.</p></section>;
}
