"use client";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { CLEAR_EDGE, MIN_GAIN } from "@/lib/advice";
import { leagueTable } from "@/lib/clubstats";
import type { RateKey } from "@/lib/detail";
import { ems } from "@/lib/fit";
import { GROUPS, show, STATS, xpOver } from "@/lib/stats";
import type { HistRow, PastSeason, Player, ProjParts } from "@/lib/types";
import { lastGws, span, totals } from "@/lib/window";
import { Bones, Chips, Door, flagged, fold, Fx, gamesOf, int, money, pct, plural, POSITION, pt, Seg, Shirt, signed, status, Table, Trio } from "./bits";
import { Attack, Defence, useDetail } from "./detail";
import { nav, shut } from "./nav";
import { useWindow } from "./players";
import { Act, Icon, Sheet, Title } from "./shell";
import { useApp } from "./state";
import { useWork } from "./work";

const PART: Record<keyof ProjParts, string> = { app: "Playing time", goals: "Goals", assists: "Assists", cs: "Clean sheet", gc: "Goals conceded", saves: "Saves", dc: "Def. contributions", bonus: "Bonus", cards: "Cards" };
interface File { rows: HistRow[]; past: PastSeason[] | null }
type Tab = "main" | "attack" | "defence" | "matches" | "all";
/** A player's full file. It is FPL's own data, except the expected points and the match details in Attack and Defence. */
export function PlayerSheet({ id }: { id: number }) {
  const { mode, s, m, player, club } = useApp(), p = player(id), [d, setD] = useState<File | null>(null), [err, setErr] = useState(false), [tab, setTab] = useState<Tab>("main"), known = s.players.some((x) => x.id === id), more = useDetail(id, known && (tab === "attack" || tab === "defence")), keeper = p.pos === 1;
  useEffect(() => { if (!known) return; let on = true; fetch(`/api/player/${id}?mode=${mode}`).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((x) => { if (on) setD(x); }, () => { if (on) setErr(true); }); return () => { on = false; }; }, [id, mode, known]);
  if (!known) return <Sheet cap={<Title>Player not found</Title>}><p>FPL no longer lists this player.</p></Sheet>;
  const wait = err ? <p className="note">His matches did not load. Close this and try again.</p> : <Bones n={5} label="Loading matches" />;
  return <Sheet tall turf cap={<><div className="who" style={{ "--len": ems(p.name, -0.04) } as CSSProperties}><Shirt id={id} /><div><Title>{p.name}</Title><p className="two">{club(p.team).name}, {POSITION[p.pos].toLowerCase()}{m.squad.some((o) => o.id === id) ? ", yours" : ""}</p></div></div><Trio items={[["Price", money(p.cost)], ["Points", int(p.points)], ["Owned by", p.owned == null ? "–" : `${p.owned}%`]]} /></>} act={<Verdict id={id} />}>
    <Seg label="Player file" value={tab} options={[["main", "Profile"], ...((keeper ? [["defence", "Saves"]] : [["attack", "Attack"], ["defence", "Defence"]]) as [Tab, string][]), ["matches", "Matches"], ["all", "Stats"]]} onChange={setTab} />
    {tab === "main" ? <Profile id={id} d={d} wait={wait} /> : tab === "attack" ? <Attack id={id} d={more} /> : tab === "defence" ? <Defence id={id} d={more} rows={d?.rows ?? null} wait={wait} /> : tab === "matches" ? (d ? <><Matches id={id} rows={d.rows} /><h2>Season by season</h2><Seasons id={id} past={d.past} /></> : wait) : <All id={id} />}</Sheet>;
}
/** The answer to the question people open a player for: is he worth a transfer in this team? */
function Verdict({ id }: { id: number }) {
  const { s, m, player, setTrial } = useApp(), c = useWork("check", m.squad.length === 15 ? { m, id } : null), n = s.forecast.gws.length, name = (i: number) => player(i).name;
  if (m.squad.length !== 15 || c?.error != null) return <Act onClick={() => shut("player")}>Done</Act>;
  if (!c) return <Act disabled sub="Trying him in your team">One moment</Act>;
  const { option: o, owned, better, why } = c.data!, good = !!o && o.net >= MIN_GAIN && better >= CLEAR_EDGE, go = () => { if (o) { setTrial(o.move); nav({ sheet: "swap" }); } };
  if (!o) return owned ? <Act sub={why} onClick={() => shut("player")}>Keep him</Act> : <Act sub={why} onClick={() => nav({ sheet: "compare" })}>Compare with your players</Act>;
  const line = `${signed(o.net)} points, next ${plural(n, "gameweek")}`;
  return owned ? <Act onClick={go} sub={good ? line : `Best swap: ${name(o.move.in)}, ${signed(o.net)} points`}>{good ? `${name(o.move.in)} looks better` : "Keep him"}</Act> : <Act onClick={go} sub={good ? line : `Best swap: ${name(o.move.out)}, ${signed(o.net)} points`}>{good ? `Buy him for ${name(o.move.out)}` : "Not worth a transfer"}</Act>;
}
function Profile({ id, d, wait }: { id: number; d: File | null; wait: ReactNode }) {
  const { s, m, setM, player, club, now, xp } = useApp(), p = player(id), c = club(p.team), gws = s.forecast.gws, k = s.clubStats[p.team], mine = m.squad.some((o) => o.id === id), held = mine ? "locks" : "excludes";
  const age = p.born ? Math.floor((now - Date.parse(p.born)) / 31_556_952_000) : null, since = p.joined ? new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(new Date(p.joined)) : null;
  const jobs = [p.pens === 1 ? "first on penalties" : p.pens === 2 ? "second on penalties" : "", p.corners === 1 ? "first on corners" : "", p.freeKicks === 1 ? "first on free kicks" : ""].filter(Boolean).join(", "), toggle = (key: "watch" | "excludes" | "locks") => setM((x) => ({ ...x, [key]: x[key].includes(id) ? x[key].filter((i) => i !== id) : [...x[key], id] }));
  return <>{flagged(p) && <p className="bad">{status(p)}. {p.news}</p>}
    <h2>Next {plural(gws.length, "gameweek")}</h2><div className="five">{gws.map((g) => <div key={g}><span className="two">GW{g}</span><Fx team={p.team} gw={g} /><b className="num">{pt(xp(id, g))}</b></div>)}</div><p className="two small">Points expected, {pt(xpOver(s, id, 5))} in total. FPL&apos;s own estimate for Gameweek {s.nextGw} is {pt(p.epNext)}.</p>
    {d ? <Form id={id} rows={d.rows} /> : wait}
    <h2>About</h2><dl className="pairs">{p.full && p.full !== p.name && <div><dt>Full name</dt><dd>{p.full}</dd></div>}{age != null && <div><dt>Age</dt><dd>{age}</dd></div>}{since && <div><dt>At {c.name} since</dt><dd>{since}</dd></div>}{p.costStart != null && <div><dt>Price this season</dt><dd>{money(p.cost - p.costStart)} to {money(p.cost)}</dd></div>}{jobs && <div><dt>Set pieces</dt><dd>{jobs[0].toUpperCase() + jobs.slice(1)}</dd></div>}</dl>
    {k?.played > 0 && <><h2>{c.name} this season</h2><Trio items={[["League place", `${leagueTable(s).indexOf(p.team) + 1} of ${s.clubs.length}`], ["Goals", `${k.gf}`], ["Conceded", `${k.ga}`], ["Clean sheets", `${k.cs}`], ["xG a match", (k.xg / k.played).toFixed(2)], ["xGA a match", (k.xga / k.played).toFixed(2)]]} /><p className="two small">Last five results <span role="img" aria-label={[...k.form].join(", ")}>{[...k.form].map((x, i) => <span key={i} className={`res ${x}`} aria-hidden="true">{x}</span>)}</span></p></>}
    <h2>Your choices</h2><div className="pills"><button type="button" className="pill" aria-pressed={m.watch.includes(id)} onClick={() => toggle("watch")}>{m.watch.includes(id) ? "Watching" : "Watch"}</button><button type="button" className="pill" aria-pressed={m[held].includes(id)} onClick={() => toggle(held)}>{mine ? "Never sell" : "Never suggest"}</button></div>
    <Door last title="Compare with another player" onClick={() => nav({ sheet: "compare" })} /></>;
}
/** Form over a period the person picks, with the gameweeks spelled out. */
function Form({ id, rows: all }: { id: number; rows: HistRow[] }) {
  const { s, player } = useApp(), [n, setN] = useState(5), p = player(id);
  const live = s.currentGw != null && !s.events.find((e) => e.id === s.currentGw)?.finished && all.some((r) => r.gw === s.currentGw), gws = lastGws([...s.events.filter((e) => e.finished).map((e) => e.id), ...(live ? [s.currentGw!] : [])], n), t = totals(all, gws), rows = gws.map((g) => all.find((r) => r.gw === g) ?? null), top = Math.max(6, ...rows.map((r) => r?.pts ?? 0));
  const cells: [string, ReactNode][] = [["Points", t.pts], ["Starts", `${t.starts} of ${t.games}`], ["Minutes", int(t.min)], ...((p.pos === 1 ? [["Saves", t.saves]] : [["Goals", t.g], ["Assists", t.a], ["xG", t.xg.toFixed(2)], ["xA", t.xa.toFixed(2)]]) as [string, ReactNode][]), ...((p.pos <= 2 ? [["Clean sheets", t.cs], ["xGA", t.xgc.toFixed(2)]] : []) as [string, ReactNode][]), ...((p.pos > 1 ? [["Def. contributions", t.dc]] : []) as [string, ReactNode][]), ["Bonus", t.bonus]];
  return <><h2>Form</h2><Seg label="Period" value={n} options={[[3, "Last 3"], [5, "Last 5"], [10, "Last 10"], [0, "Season"]]} onChange={setN} />
    <div className="cols" role="img" aria-label={`Points by gameweek: ${gws.map((g, i) => `${g}, ${rows[i]?.pts ?? 0}`).join("; ")}`}>{gws.map((g, i) => { const v = rows[i]?.pts ?? 0; return <span key={g}>{gws.length <= 10 && <b className="num">{rows[i]?.min ? v : "–"}</b>}<i style={{ height: `${Math.max(3, (Math.max(0, v) / top) * 72)}px` }} />{(gws.length <= 10 || g % 2 === 1) && <em>{g}</em>}</span>; })}</div>
    <p className="two small">Points in {span(gws)}. A dash means he did not play.{live ? ` Bonus points for Gameweek ${s.currentGw} are not final.` : ""}</p><Trio items={cells} /></>;
}
function Matches({ id, rows }: { id: number; rows: HistRow[] }) {
  const { s, player } = useApp(), p = player(id), list = [...rows].sort((a, b) => b.gw - a.gw); if (!list.length) return <p>No matches yet this season.</p>;
  return <><p className="two small">Every gameweek this season, newest first.</p><Table label="Match by match" head={<><th scope="col">Match</th>{["Pts", "Min", "G", "A", "xG", "xA", ...(p.pos <= 2 ? ["CS", "xGA"] : []), ...(p.pos === 1 ? ["Saves"] : ["DC"]), "Bonus"].map((x) => <th scope="col" key={x}>{x}</th>)}</>}>{list.map((r) => <tr key={r.gw}><th scope="row"><span className="two">{r.gw}</span> {gamesOf(s.fixtures, p.team, r.gw).length > 0 && <Fx team={p.team} gw={r.gw} />}</th><td><b>{r.pts}</b></td><td>{r.min || "–"}</td><td>{r.g}</td><td>{r.a}</td><td>{r.xg.toFixed(2)}</td><td>{r.xa.toFixed(2)}</td>{p.pos <= 2 && <><td>{r.cs}</td><td>{r.xgc.toFixed(2)}</td></>}<td>{p.pos === 1 ? r.saves : r.dc}</td><td>{r.bonus}</td></tr>)}</Table><p className="two small">DC is defensive contributions. The fixtures are those of his club now.</p></>;
}
function Seasons({ id, past }: { id: number; past: PastSeason[] | null }) {
  const { s, player } = useApp(), p = player(id), f = (x: number | null) => (x == null ? "–" : x.toFixed(1));
  return <><p className="two small">{past == null ? "FPL did not send his earlier seasons. Close this and try again." : !past.length ? "FPL has no earlier Premier League seasons for him." : "Premier League seasons in FPL. A dash means FPL did not record it then."}</p><Table label="Season by season" head={<><th scope="col">Season</th>{["Pts", "Min", "Starts", "G", "A", "xG", "xA", "CS", "Bonus", "Price"].map((x) => <th scope="col" key={x}>{x}</th>)}</>}><tr><th scope="row">{s.season}</th><td><b>{int(p.points)}</b></td><td>{int(p.minutes)}</td><td>{int(p.starts)}</td><td>{int(p.goals)}</td><td>{int(p.assists)}</td><td>{f(p.xg)}</td><td>{f(p.xa)}</td><td>{int(p.cs)}</td><td>{int(p.bonus)}</td><td>{money(p.cost)}</td></tr>{(past ?? []).map((x) => <tr key={x.season}><th scope="row">{x.season}</th><td><b>{x.pts}</b></td><td>{int(x.min)}</td><td>{int(x.starts)}</td><td>{x.g}</td><td>{x.a}</td><td>{f(x.xg)}</td><td>{f(x.xa)}</td><td>{x.cs}</td><td>{x.bonus}</td><td>{money(x.to)}</td></tr>)}</Table></>;
}
function All({ id }: { id: number }) {
  const { s, player } = useApp(), p = player(id), g = s.forecast.gws[0], next = s.forecast.players[id]?.gws[g], parts = next ? (Object.entries(next.parts) as [keyof ProjParts, number][]).filter(([, v]) => Math.abs(v) >= 0.05) : [];
  return <><p className="two small">Straight from FPL, season so far unless the label says otherwise. A dash means FPL has not published it.</p><div>{GROUPS.map((gr) => <details key={gr} className="fold" open={gr === "Points and value"}><summary>{gr}</summary><div><dl className="pairs">{STATS.filter((x) => x.group === gr).map((x) => <div key={x.key} title={x.help}><dt>{x.label}</dt><dd>{show(x, x.get(p, s))}</dd></div>)}</dl></div></details>)}
    {next && <details className="fold"><summary>How the Gameweek {g} forecast adds up</summary><div><dl className="pairs">{parts.map(([k, v]) => <div key={k}><dt>{PART[k]}</dt><dd>{signed(v)}</dd></div>)}<div className="total"><dt>Points expected</dt><dd>{pt(next.xp)}</dd></div></dl><p className="two small">{pct(next.pStart)} chance of starting, {Math.round(next.xMin)} minutes expected.{s.forecast.players[id].assumptions.map((x) => ` ${x}.`)}</p></div></details>}</div></>;
}

/** Two players side by side. The better figure in each row is bold. */
export function CompareSheet({ id }: { id: number }) {
  const { s, m, player, club, xp } = useApp(), a = player(id), [other, setOther] = useState(0), [q, setQ] = useState(""), w = useWindow(5, other > 0), gws = s.forecast.gws, more = [useDetail(id, other > 0), useDetail(other, other > 0)];
  if (!other) {
    const f = fold(q.trim()), mine = new Set(m.squad.map((o) => o.id)), found = s.players.filter((p) => p.id !== id && (f ? fold(`${p.name} ${p.full ?? ""} ${club(p.team).name}`).includes(f) : p.pos === a.pos)).sort((x, y) => Number(mine.has(y.id)) - Number(mine.has(x.id)) || (xpOver(s, y.id, 5) ?? 0) - (xpOver(s, x.id, 5) ?? 0)).slice(0, 25);
    return <Sheet tall step="pick" cap={<><Title>Compare {a.name}</Title><label className="field"><Icon name="market" /><span className="sr">Search for the other player</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="With which player?" autoComplete="off" autoCorrect="off" spellCheck={false} /></label></>}><ul>{found.map((p) => <li key={p.id}><button type="button" className="li tall" onClick={() => setOther(p.id)}><Shirt id={p.id} /><span className="grow"><b>{p.name}</b><span className="two">{club(p.team).name}, {money(p.cost)}{mine.has(p.id) ? ", yours" : ""}</span></span></button></li>)}</ul></Sheet>;
  }
  const b = player(other), ps = [a, b], t = (p: Player) => w.data?.players[p.id], per = (p: Player, k: RateKey) => { const d = more[ps.indexOf(p)]; return d && d !== "failed" ? d.rates[k]?.v : null; }, rows: [string, (p: Player) => number | null | undefined, (v: number) => string, boolean?][] = [["Price", (p) => p.cost, money], [`Points expected, GW${gws[0]}`, (p) => xp(p.id), pt, true], [`Points expected, next ${gws.length}`, (p) => xpOver(s, p.id, 5), pt, true], ["Chance of starting", (p) => s.forecast.players[p.id]?.gws[gws[0]]?.pStart, pct, true], ["Points, last 5", (p) => t(p)?.pts, String, true], ["xG, last 5", (p) => t(p)?.xg, (v) => v.toFixed(2), true], ["xA, last 5", (p) => t(p)?.xa, (v) => v.toFixed(2), true], ["Minutes, last 5", (p) => t(p)?.min, String, true], ...(ps.every((p) => p.pos === 1) ? [["Saves per 90", "saves"], ["Goals prevented per 90", "prevented"]] : [["Shots per 90", "shots"], ["Touches in the box per 90", "box"], ["Chances created per 90", "made"], ["Def. contributions per 90", "dc"]]).map(([label, k]): [string, (p: Player) => number | null | undefined, (v: number) => string, boolean] => [label, (p) => per(p, k as RateKey), (v) => v.toFixed(k === "prevented" ? 2 : 1), true]), ["Points, season", (p) => p.points, String, true], ["Owned by", (p) => p.owned, (v) => `${v}%`]];
  return <Sheet tall step="both" cap={<><div className="who"><Shirt id={a.id} /><Shirt id={b.id} /></div><Title>{a.name} or {b.name}</Title></>}>
    <Table fit label="Comparison" head={<><th scope="col"><span className="sr">Measure</span></th>{ps.map((p) => <th scope="col" key={p.id}>{p.name}</th>)}</>}>{rows.map(([label, get, text, better]) => { const v = ps.map(get), best = better && v.every((x) => x != null) && v[0] !== v[1] ? Math.max(...(v as number[])) : null; return <tr key={label}><th scope="row">{label}</th>{v.map((x, i) => <td key={ps[i].id} className={x != null && x === best ? "win" : undefined}>{x == null ? "–" : text(x)}</td>)}</tr>; })}</Table>
    {ps.map((p) => <div key={p.id} className="run" style={{ border: 0 }}><b>{p.name}</b><Chips team={p.team} gws={gws} /></div>)}
    <button type="button" className="quiet" onClick={() => setOther(0)}>Choose another player</button></Sheet>;
}
