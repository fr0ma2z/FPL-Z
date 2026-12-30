"use client";
import { Door } from "./bits";
import { nav } from "./nav";
import { Act, Sheet, Title } from "./shell";
import { useApp } from "./state";
/** Everything that is not one of the three tabs. */
export function MenuSheet() {
  const { s, mode, tz, setTz, time, refresh, busy } = useApp(), to = (over: string) => () => nav({ sheet: null, over }, true), at = s.sources.map((x) => x.retrievedAt).filter((x) => x != null).sort().at(-1) ?? null;
  return <Sheet cap={<><Title>FPL Z</Title><p className="two">Know your best move before every deadline</p></>} act={<Act mid disabled={busy} sub={`FPL data from ${time(at, "short")}`} onClick={refresh}>{busy ? "Refreshing" : "Refresh"}</Act>}>
    <nav aria-label="More"><Door title="Team analysis" sub="Strongest players and weak spots" onClick={to("analysis")} /><Door title="Team settings" sub="Prices, transfers, chips and your link" onClick={to("team")} /><Door title="Fixtures" sub="Your players and every club" onClick={to("fixtures")} /><Door title="Club table" sub="Results, xG and xGA" onClick={to("clubs")} /><Door title="Every FPL stat" sub="All figures, with a download" onClick={to("stats")} /><Door title="What it has learned" sub="How close the forecast comes" onClick={to("record")} last /></nav>
    <label>Time zone<select className="box" value={tz} onChange={(e) => setTz(e.target.value)}><option value="Europe/Skopje">Skopje</option><option value="Europe/London">London</option><option value="device">This device</option><option value="UTC">UTC</option></select></label>
    {mode === "demo" && <button type="button" className="quiet" onClick={() => nav({ mode: "live", sheet: null })}>Leave the demo and use live data</button>}
    <p className="two small">FPL Z is independent. It is not connected to the Premier League and never makes transfers for you. Forecasts are estimates.</p></Sheet>;
}
