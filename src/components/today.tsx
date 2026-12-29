"use client";
import { STAT, xpOver } from "@/lib/stats";
import { Door, flagged, Fx, gamesOf, Legend, money, Pitch, plural } from "./bits";
import { NewWeek, Welcome } from "./import";
import { useApp } from "./state";
import { Suggest } from "./suggest";

/** Opens on the team the person really has. Suggestions wait behind one button. */
export function Today() {
  const { m } = useApp();
  if (!m.squad.length) return <Welcome />;
  return m.picked ? <Home /> : <Suggest />;
}
/** The team as FPL has it. Nothing on this pitch comes from the forecast. */
function Home() {
  const { s, m, player, go } = useApp(), p = m.picked!, l = p.lineup, live = p.gw === s.currentGw;
  const points = (id: number) => { const q = player(id); if (!q || !live || !gamesOf(s.fixtures, q.team, p.gw).some((x) => x.started)) return null; const v = STAT.get("event_points")!.get(q, s); return v == null ? null : `${v * (id === l.captain ? p.captainX : 1)} pts`; };
  const known = m.confirmed || !!m.recent?.length;
  return <><NewWeek /><div className="head"><div><h1>My team</h1><p className="muted">Your Gameweek {p.gw} picks</p></div><dl className="tiles"><div><dt>Bank</dt><dd>{money(m.bank)}</dd></div>{known && <div><dt>Free transfers</dt><dd>{m.free}</dd></div>}</dl></div>
    <div className="home"><Pitch l={l} gw={p.gw} note={points} label={`Your gameweek ${p.gw} team`} />
      <div className="cta"><button type="button" className="primary big-button" onClick={() => go("suggestions")}>Gameweek {s.nextGw} suggestions</button></div>
      <Ahead /></div>
    <div className="doors"><Door to="analysis" title="Team analysis" sub="Strongest players and weak spots" /><Door to="team" title="Team settings" sub={`Prices, chips and ${plural(m.squad.length, "player")}`} /></div></>;
}
/** The squad's next matches in FPL colours. */
export function Ahead() {
  const { s, m, player } = useApp(), gws = s.forecast.gws, rows = [...m.squad].map((o) => player(o.id)!).filter(Boolean).sort((a, b) => a.pos - b.pos || (xpOver(s, b.id, gws.length) ?? 0) - (xpOver(s, a.id, gws.length) ?? 0));
  return <section className="ahead"><div className="between row"><h2>Next {gws.length} fixtures</h2></div><Legend />
    <div className="grid" role="table" aria-label="Fixtures for your squad"><div role="row" className="grid-row grid-head"><span role="columnheader">Player</span>{gws.map((g) => <span role="columnheader" key={g}>GW{g}</span>)}</div>
      {rows.map((p) => <div role="row" className="grid-row" key={p.id}><span role="rowheader" className="grid-name"><GridName id={p.id} /></span>{gws.map((g) => <span role="cell" key={g}><Fx team={p.team} gw={g} xp={s.forecast.players[p.id].gws[g].xp} /></span>)}</div>)}</div>
    <p className="muted small">The small number is expected points. {rows.some(flagged) ? "Flagged players are marked." : ""}</p></section>;
}
function GridName({ id }: { id: number }) { const { player, open } = useApp(), p = player(id)!; return <button type="button" className="link" onClick={() => open(id)}>{p.name}{flagged(p) && <span className="flag"><span aria-hidden="true">!</span><span className="sr">Flagged</span></span>}</button>; }
