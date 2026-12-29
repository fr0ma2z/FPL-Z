"use client";
import { useMemo, useState } from "react";
import type { SquadLine } from "@/lib/advice";
import { pointsFrom, type Plan } from "@/lib/decision";
import { chipOptions } from "@/lib/decision";
import { GROUPS, show, STAT, STATS, type Group } from "@/lib/stats";
import { CHIP_LABEL } from "@/lib/types";
import { flagged, Name, pt, signed, Table } from "./bits";
import { useApp } from "./state";
const ACTION = { swap: "Swap first", upgrade: "Could upgrade", keep: "Keep", locked: "Kept by you" } as const;
const SUMMARY = ["xp1", "xp3", "xp5", "points", "xg", "xgc", "xa", "xgi", "form", "starts", "minutes", "dc", "bonus", "ict_index", "owned", "cost"];
const SUMS = new Set(["xp1", "xp3", "xp5", "points", "event_points", "goals", "assists", "xg", "xa", "xgi", "bonus", "cs", "cost"]);

export function Suggestions({ hold, lines }: { hold: Plan; lines: SquadLine[] }) {
  const { s, m, player, source } = useApp(), g = s.forecast.gws[0], pts = pointsFrom(s, source), l = hold.lineups[g];
  const caps = useMemo(() => [...l.xi].sort((a, b) => (pts(b, g) ?? 0) - (pts(a, g) ?? 0)).slice(0, 3), [l, pts, g]), chip = useMemo(() => (source === "fplz" ? chipOptions(s, m, s.forecast.gws)[0] ?? null : null), [s, m, source]);
  const doubt = m.squad.map((o) => player(o.id)!).filter(flagged), rows = lines.filter((x) => x.action === "swap" || x.action === "upgrade").sort((a, b) => b.best!.net - a.best!.net).slice(0, 5);
  return <section className="panel"><h2>Suggestions for your squad</h2><div className="two even">
    <div className="stack"><h3>Transfers worth a look</h3>{rows.length ? <ul className="list">{rows.map((x) => <li key={x.id} className="row between"><span className="row" style={{ gap: "0.375rem" }}><span>{player(x.id)!.name} to</span><Name id={x.best!.move.in} /></span><b className="num">{signed(x.best!.net)}</b></li>)}</ul> : <p>No swap gains half a point. Save the transfer.</p>}<p className="muted small">Each line is one move on its own, after points costs.</p></div>
    <div className="stack"><h3>Captain in GW{g}</h3><ol className="list">{caps.map((i, n) => <li key={i} className="row between"><Name id={i} /><span className="num">{pt(pts(i, g))}{n === 0 ? ", captain" : n === 1 ? ", vice" : ""}</span></li>)}</ol>
      <h3>Bench order</h3><p>{l.bench.map((i) => player(i)!.name).join(", ")}</p>
      {chip && <><h3>Best chip in the next {s.forecast.gws.length}</h3><p>{CHIP_LABEL[chip.chip]} in GW{chip.gw}, about {signed(chip.gain)} points. It can wait until GW{chip.window.stop}.</p></>}
      {doubt.length > 0 && <><h3>Check before the deadline</h3><ul className="list">{doubt.map((p) => <li key={p.id}><Name id={p.id} team={false} /> <span className="muted small">{p.news}</span></li>)}</ul></>}</div></div></section>;
}
export function SquadTable({ lines }: { lines: SquadLine[] }) {
  const { s, m, player } = useApp(), [group, setGroup] = useState<"sum" | Group>("sum"), cols = group === "sum" ? SUMMARY.map((k) => STAT.get(k)!) : STATS.filter((x) => x.group === group), order = [...lines].sort((a, b) => player(a.id)!.pos - player(b.id)!.pos || Number(b.starts) - Number(a.starts));
  const total = (k: (typeof cols)[number]) => { if (!SUMS.has(k.key)) return ""; const v = m.squad.map((o) => k.get(player(o.id)!, s)); return v.some((x) => x == null) ? "–" : show(k, v.reduce<number>((a, x) => a + x!, 0)); };
  return <section className="panel"><div className="row between"><h2>Your squad in numbers</h2><label className="row small">Show<select value={group} onChange={(e) => setGroup(e.target.value as Group)}><option value="sum">Key figures</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></label></div>
    <Table label="Your squad" head={<><th scope="col">Player</th><th scope="col" className="l">Suggestion</th><th scope="col" className="l">Best swap</th>{cols.map((c) => <th scope="col" key={c.key} title={c.help}>{c.label}</th>)}</>}>{order.map((x) => { const p = player(x.id)!; return <tr key={x.id}><th scope="row"><Name id={x.id} /></th><td className="l">{ACTION[x.action]}{x.starts ? "" : ", bench"}</td><td className="l">{x.best && x.best.net > 0 ? `${player(x.best.move.in)!.name} ${signed(x.best.net)}` : "None better"}</td>{cols.map((c) => <td key={c.key}>{show(c, c.get(p, s))}</td>)}</tr>; })}<tr className="sumrow"><th scope="row">All 15</th><td /><td />{cols.map((c) => <td key={c.key}>{total(c)}</td>)}</tr></Table>
    <p className="muted small">xPts are FPL Z expected points. Totals add all 15 players without a captain. xGA is what opponents were expected to score while the player was on the pitch. Use the list above for every other FPL figure.</p></section>;
}
