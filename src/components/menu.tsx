"use client";
import { Door } from "./bits";
import { Learned, Purse } from "./home";
import { nav } from "./nav";
import { Act, Sheet, Title } from "./shell";
import { useApp } from "./state";
/** Everything that is not one of the three tabs, in three short groups. */
export function MenuSheet() {
  const { m, mode, tz, setTz, setTrial, refresh, busy } = useApp(), to = (over: string) => () => nav({ sheet: null, over }, true), team = m.squad.length > 0;
  return <Sheet tall cap={<Title>FPL Z</Title>} act={<Act disabled={busy} onClick={refresh}>{busy ? "Refreshing" : "Refresh"}</Act>}>
    <Learned onClick={to("record")} />
    <h2>Your team</h2><nav aria-label="Your team"><Purse go={() => { setTrial({ out: 0, in: 0, own: true }); nav({ sheet: "swap" }, true); }} />{team && <><Door title="Strong and weak spots" onClick={to("analysis")} /><Door title="Chips" onClick={to("chips")} /></>}<Door last title="Team settings" onClick={to("team")} /></nav>
    <h2>The league</h2><nav aria-label="The league"><Door title="Fixtures" onClick={to("fixtures")} /><Door title="Club table" onClick={to("clubs")} /><Door last title="Every FPL stat" onClick={to("stats")} /></nav>
    <label>Time zone<select className="box" value={tz} onChange={(e) => setTz(e.target.value)}><option value="Europe/Skopje">Skopje</option><option value="Europe/London">London</option><option value="device">This device</option><option value="UTC">UTC</option></select></label>
    {mode === "demo" && <button type="button" className="quiet" onClick={() => nav({ mode: "live", sheet: null })}>Leave the demo and use live data</button>}
    <p className="two small">FPL Z is independent. It is not connected to the Premier League and never makes transfers for you. Forecasts are estimates.</p></Sheet>;
}
