"use client";
import { useEffect, useMemo, useState } from "react";
import { fresh, type Manager, type Move } from "@/lib/decision";
import { xpOver } from "@/lib/stats";
import { POSITIONS, POS_NAME, type Player, type Snapshot } from "@/lib/types";
import { span, type Totals } from "@/lib/window";
import { Bones, flagged, fold, int, money, Row, Seg } from "./bits";
import { nav, shut } from "./nav";
import { Act, Icon, Screen, Sheet, Title } from "./shell";
import { FILTER, useApp } from "./state";
import { useAnswer } from "./work";

/** What the list can be ranked by. "next" looks ahead, "past" adds up finished gameweeks, "now" has no period. */
interface Measure { key: string; label: string; kind: "next" | "past" | "now"; dp: number; col?: keyof Totals; get?: (p: Player) => number | null; show?: (v: number) => string }
const past = (key: keyof Totals, label: string, dp = 0): Measure => ({ key, label, kind: "past", dp, col: key });
const MEASURES: Measure[] = [
  { key: "xp", label: "Points expected", kind: "next", dp: 1 }, past("pts", "Points"), past("xgi", "xG + xA", 2), past("xg", "xG", 2), past("xa", "xA", 2), past("xgc", "xGA", 2), past("g", "Goals"), past("a", "Assists"), past("cs", "Clean sheets"), past("dc", "Def. contributions"), past("saves", "Saves"), past("bonus", "Bonus"), past("min", "Minutes"),
  { key: "owned", label: "Owned by", kind: "now", dp: 1, get: (p) => p.owned, show: (v) => `${v.toFixed(1)}%` }, { key: "cost", label: "Price", kind: "now", dp: 1, get: (p) => p.cost, show: money },
];
export type Win = { gws: number[]; players: Record<number, Totals> };
/** Totals for every player over the last n finished gameweeks. */
export function useWindow(n: number, on = true) {
  const { mode, s } = useApp(), k = `${mode}:${s.asOf}:${n}`, [w, setW] = useState<{ k: string; d: Win | null } | null>(null);
  useEffect(() => { if (!on) return; let live = true; fetch(`/api/window?last=${n}&mode=${mode}`).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((d) => { if (live) setW({ k, d }); }, () => { if (live) setW({ k, d: null }); }); return () => { live = false; }; }, [k, n, mode, on]);
  return w?.k === k ? { ready: true, data: w.d } : { ready: false, data: null };
}
function usePeople() {
  const { s, m, club, filter: f } = useApp(), M = MEASURES.find((x) => x.key === f.key)!, w = useWindow(f.back, M.kind === "past"), wait = M.kind === "past" && !w.ready;
  const value = (p: Player) => (M.kind === "next" ? xpOver(s, p.id, f.ahead) : M.kind === "now" ? M.get!(p) : w.data ? w.data.players[p.id]?.[M.col!] ?? 0 : null), text = (v: number | null) => (v == null ? "–" : M.show ? M.show(v) : v.toLocaleString("en-GB", { minimumFractionDigits: M.dp, maximumFractionDigits: M.dp }));
  const rows = useMemo(() => {
    const q = fold(f.q.trim()), mine = new Set(m.squad.map((o) => o.id)), hit = (p: Player) => { if (!q) return 0; const n = fold(p.name); if (n.startsWith(q)) return 1; return fold(`${p.name} ${p.full ?? ""} ${club(p.team).name} ${club(p.team).short}`).includes(q) ? 2 : -1; };
    return s.players.flatMap((p) => { const h = hit(p); return h < 0 || (f.pos && p.pos !== f.pos) || (f.team && p.team !== f.team) || (f.max && p.cost > f.max * 10) || (f.who === "mine" && !mine.has(p.id)) || (f.who === "watch" && !m.watch.includes(p.id)) || (f.who === "fit" && flagged(p)) ? [] : [{ p, h, v: value(p) }]; }).sort((a, b) => a.h - b.h || (b.v ?? -1) - (a.v ?? -1) || a.p.id - b.p.id);
  }, [s, f, w.data, m.squad, m.watch]); // eslint-disable-line react-hooks/exhaustive-deps -- value reads only these
  const period = M.kind === "next" ? (f.ahead === 1 ? "next gameweek" : `next ${f.ahead} gameweeks`) : M.kind === "now" ? "today" : !w.data ? "" : f.back ? `last ${f.back} gameweeks` : "season so far", full = M.kind === "next" ? span(s.forecast.gws.slice(0, f.ahead)) : w.data && M.kind === "past" ? span(w.data.gws) : "";
  return { rows, M, wait, failed: M.kind === "past" && w.ready && !w.data, text, period, full };
}
/** The swap that adds the most from the players on the list. The app's own suggestion comes first whenever it is on it, so the two never disagree. */
function bestSwap(s: Snapshot, m: Manager, pool: Player[], weeks: number, top: Move | null): Move | null {
  if (m.squad.length !== 15) return null; if (top && pool.some((p) => p.id === top.in)) return top;
  const by = new Map(s.players.map((p) => [p.id, p])), own = m.squad.flatMap((o) => { const p = by.get(o.id); return p ? [{ o, p }] : []; }), had = new Set(m.squad.map((o) => o.id)), last = fresh(s, m, s.forecast.gws[0]), sum = (id: number) => xpOver(s, id, weeks) ?? 0; let best: Move | null = null, most = 0;
  for (const p of pool) if (p.eligible && !had.has(p.id) && !flagged(p) && !m.excludes.includes(p.id) && !last.sold.has(p.id)) for (const { o, p: x } of own) {
    if (x.pos !== p.pos || p.cost > o.sell + m.bank || m.locks.includes(o.id) || last.bought.has(o.id) || own.filter((y) => y.p.team === p.team && y.p.id !== x.id).length >= s.rules.clubLimit) continue;
    const gain = sum(p.id) - sum(x.id); if (gain > most) { most = gain; best = { out: x.id, in: p.id }; }
  }
  return best;
}
export function Players() {
  const { s, m, player, club, filter: f, setFilter } = useApp(), { rows, M, wait, failed, text, period, full } = usePeople(), [n, setN] = useState(30), mine = new Set(m.squad.map((o) => o.id)), used = Number(f.team > 0) + Number(f.max > 0) + Number(f.who !== "all");
  const q = f.q.trim(), a = useAnswer(), top = a.state === "ready" ? (a.r.advice.top?.move ?? null) : null, swap = q || f.key !== "xp" ? null : bestSwap(s, m, rows.map((x) => x.p), f.ahead, top), pick = q ? rows[0]?.p : swap ? player(swap.in) : rows.find((x) => !mine.has(x.p.id) && !flagged(x.p))?.p, open = () => pick && nav({ player: pick.id });
  const act = pick ? <Act onClick={open} sub={q ? "Open the full profile" : swap ? `Best swap for ${player(swap.out).name}` : "First on this list"}>{pick.name}</Act> : <Act mid onClick={() => setFilter({ ...FILTER, key: f.key })}>Show all players</Act>;
  return <Screen title="Players" act={act} tools={<button type="button" className="round press" aria-label="Rank and filter" onClick={() => nav({ sheet: "filter" })}><Icon name="sort" />{used > 0 && <em>{used}</em>}</button>} hero={<form role="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); if (q) open(); }}><label className="field"><Icon name="market" /><span className="sr">Check your player</span><input type="search" value={f.q} onChange={(e) => { setFilter({ q: e.target.value }); setN(30); }} placeholder="Check your player" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" />{f.q && <button type="button" aria-label="Clear search" onClick={() => setFilter({ q: "" })}><Icon name="x" /></button>}</label></form>}>
    <div style={{ padding: "12px 0 2px" }}><Seg label="Position" value={f.pos} options={[[0, "All"], ...POSITIONS.map((p) => [p, POS_NAME[p]] as [typeof p, string])]} onChange={(pos) => { setFilter({ pos: pos as typeof f.pos }); setN(30); }} /></div>
    <button type="button" className="learned" onClick={() => nav({ sheet: "filter" })}><b>{M.label}</b><span title={full}><span className="sr">, </span>{period ? period[0].toUpperCase() + period.slice(1) : "Loading"}<Icon name="go" /><span className="sr">Change</span></span></button>
    {failed ? <p className="note" style={{ marginTop: 14 }}>These figures did not load. Choose another period, or try again in a minute.</p> : wait ? <Bones n={8} label="Loading figures" /> : rows.length ? <ul className="people">{rows.slice(0, n).map(({ p, v }) => <li key={p.id}><Row id={p.id} className="tall" marks={mine.has(p.id) ? <span className="yours">Yours</span> : null} sub={`${club(p.team).name}, ${money(p.cost)}`}><b className="num">{text(v)}</b></Row></li>)}</ul> : <p className="two" style={{ paddingTop: 18 }}>No player found.</p>}
    {rows.length > n && !wait && <button type="button" className="quiet" onClick={() => setN(n + 50)}>Show 50 more of {int(rows.length)}</button>}</Screen>;
}
/** Rank, period and filters, all in one place. */
export function FilterSheet() {
  const { s, m, filter: f, setFilter } = useApp(), { rows, M, full } = usePeople(), pill = (on: boolean, text: string, set: () => void, off = false) => <button type="button" className="pill" key={text} aria-pressed={on} disabled={off} onClick={set}>{text}</button>;
  return <Sheet tall cap={<><Title>Rank and filter</Title><p className="two">{full || "Figures as of today"}</p></>} act={<><Act mid onClick={() => shut("sheet")}>Show {int(rows.length)} players</Act><button type="button" className="quiet" onClick={() => setFilter(FILTER)}>Reset</button></>}>
    <h2>Rank by</h2><div className="pills">{MEASURES.map((x) => pill(x.key === f.key, x.label, () => setFilter({ key: x.key })))}</div>
    {M.kind !== "now" && <><h2>Period</h2><div className="pills">{M.kind === "next" ? [1, 3, 5].map((x) => pill(f.ahead === x, x === 1 ? "Next gameweek" : `Next ${x}`, () => setFilter({ ahead: x }))) : [3, 5, 10, 0].map((x) => pill(f.back === x, x ? `Last ${x}` : "Season so far", () => setFilter({ back: x })))}</div></>}
    <h2>Players</h2><div className="pills">{([["all", "Everyone"], ["mine", "My players"], ["watch", "Watching"], ["fit", "Fit to play"]] as const).map(([k, t]) => pill(f.who === k, t, () => setFilter({ who: k }), (k === "watch" && !m.watch.length) || (k === "mine" && !m.squad.length)))}</div>
    <div className="form"><label>Club<select className="box" value={f.team} onChange={(e) => setFilter({ team: Number(e.target.value) })}><option value={0}>All clubs</option>{s.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Highest price<select className="box" value={f.max} onChange={(e) => setFilter({ max: Number(e.target.value) })}><option value={0}>Any</option>{[4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 9, 10, 12].map((x) => <option key={x} value={x}>£{x.toFixed(1)}m</option>)}</select></label></div></Sheet>;
}
