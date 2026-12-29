"use client";
import { useMemo, useState } from "react";
import type { SquadLine } from "@/lib/advice";
import { pointsFrom, type Plan } from "@/lib/decision";
import { chipOptions } from "@/lib/decision";
import { GROUPS, show, STAT, STATS, type Group } from "@/lib/stats";
import { CHIP_LABEL } from "@/lib/types";
import { flagged, Name, pt, Shirt, signed, Table } from "./bits";
import { useApp } from "./state";
const ACTION = { swap: "Swap first", upgrade: "Could upgrade", keep: "Keep", locked: "Kept by you" } as const;
const SUMMARY = ["xp1", "xp3", "xp5", "points", "xg", "xgc", "xa", "xgi", "form", "starts", "minutes", "dc", "bonus", "ict_index", "owned", "cost"];
const SUMS = new Set(["xp1", "xp3", "xp5", "points", "event_points", "goals", "assists", "xg", "xa", "xgi", "bonus", "cs", "cost"]);

export function Suggestions({ hold, lines, act }: { hold: Plan; lines: SquadLine[]; act: boolean }) {
  const { s, m, player, source } = useApp(), g = s.forecast.gws[0], pts = pointsFrom(s, source), l = hold.lineups[g];
  const caps = useMemo(() => [...l.xi].sort((a, b) => (pts(b, g) ?? 0) - (pts(a, g) ?? 0)).slice(0, 3), [l, pts, g]), chip = useMemo(() => (source === "fplz" ? chipOptions(s, m, s.forecast.gws)[0] ?? null : null), [s, m, source]);
  const doubt = m.squad.map((o) => player(o.id)!).filter(flagged), rows = lines.filter((x) => x.action === "swap" || x.action === "upgrade").sort((a, b) => b.best!.net - a.best!.net).slice(0, 5);
  return <><section className="panel"><h3>{act ? "Transfers worth a look" : "Closest swaps, none clear enough"}</h3>{rows.length ? <ul className="list">{rows.map((x) => <li key={x.id} className="move"><Shirt id={x.best!.move.in} on={x.action === "swap"} /><div><Name id={x.best!.move.in} /><p className="muted small">for {player(x.id)!.name}</p></div><b>{signed(x.best!.net)}</b></li>)}</ul> : <p>No swap gains half a point. Save the transfer.</p>}<p className="muted small">Each is one move on its own, after points costs.</p></section>
    <section className="panel"><h3>Captain and bench</h3><div className="cap-pick"><Shirt id={caps[0]} /><div><p className="big">{player(caps[0])!.name}</p><p className="muted small">Captain in GW{g}, {pt(pts(caps[0], g))} points before doubling</p></div></div>
      <ul className="list">{caps.slice(1).map((i, n) => <li key={i} className="row between"><Name id={i} /><span className="num">{pt(pts(i, g))}{n === 0 ? ", vice" : ""}</span></li>)}<li><p>{l.bench.map((i) => player(i)!.name).join(", ")}</p><p className="muted small">Bench, in this order</p></li>
        {chip && <li><p>{CHIP_LABEL[chip.chip]} in GW{chip.gw}, about {signed(chip.gain)}</p><p className="muted small">Best chip in the next {s.forecast.gws.length}. Use it by GW{chip.window.stop}.</p></li>}
        {doubt.map((p) => <li key={p.id}><Name id={p.id} team={false} /><p className="muted small">{p.news}</p></li>)}</ul></section></>;
}
export function SquadTable({ lines }: { lines: SquadLine[] }) {
  const { s, m, player } = useApp(), [group, setGroup] = useState<"sum" | Group>("sum"), cols = group === "sum" ? SUMMARY.map((k) => STAT.get(k)!) : STATS.filter((x) => x.group === group), order = [...lines].sort((a, b) => player(a.id)!.pos - player(b.id)!.pos || Number(b.starts) - Number(a.starts));
  const total = (k: (typeof cols)[number]) => { if (!SUMS.has(k.key)) return ""; const v = m.squad.map((o) => k.get(player(o.id)!, s)); return v.some((x) => x == null) ? "–" : show(k, v.reduce<number>((a, x) => a + x!, 0)); };
  return <section className="panel"><div className="row between"><h2>Your squad in numbers</h2><label className="row small">Show<select value={group} onChange={(e) => setGroup(e.target.value as Group)}><option value="sum">Key figures</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></label></div>
    <Table label="Your squad" head={<><th scope="col">Player</th>{cols.slice(0, 3).map((c) => <th scope="col" key={c.key} title={c.help}>{c.label}</th>)}<th scope="col" className="l">Suggestion</th><th scope="col" className="l">Best swap</th>{cols.slice(3).map((c) => <th scope="col" key={c.key} title={c.help}>{c.label}</th>)}</>}>{order.map((x) => { const p = player(x.id)!; return <tr key={x.id}><th scope="row"><Name id={x.id} /></th>{cols.slice(0, 3).map((c) => <td key={c.key}>{show(c, c.get(p, s))}</td>)}<td className="l">{x.action === "swap" || x.action === "upgrade" ? <span className={`tag ${x.action === "swap" ? "do" : "may"}`}>{ACTION[x.action]}</span> : <span className="muted">{ACTION[x.action]}</span>}{x.starts ? "" : <span className="muted">, bench</span>}</td><td className="l">{x.best && x.best.net > 0 ? `${player(x.best.move.in)!.name} ${signed(x.best.net)}` : "None better"}</td>{cols.slice(3).map((c) => <td key={c.key}>{show(c, c.get(p, s))}</td>)}</tr>; })}<tr className="sumrow"><th scope="row">All 15</th>{cols.slice(0, 3).map((c) => <td key={c.key}>{total(c)}</td>)}<td /><td />{cols.slice(3).map((c) => <td key={c.key}>{total(c)}</td>)}</tr></Table>
    <p className="muted small">xPts are FPL Z expected points. Totals add all 15 players without a captain. xGA is what opponents were expected to score while the player was on the pitch. Use the list above for every other FPL figure.</p></section>;
}
