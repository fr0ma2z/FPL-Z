"use client";
import { useRef, type CSSProperties, type PointerEvent as Point, type ReactNode } from "react";
import { ems } from "@/lib/fit";
import { formation } from "@/lib/formation";
import { flagged, Shirt, status } from "./bits";
import { nav } from "./nav";
import { Icon, type IconName } from "./shell";
import { useApp } from "./state";
import { Tabs } from "./tabs";

/** The row under the pitch where the substitutes stand. Rows 0 to 3 are the pitch, goalkeeper first. */
export const DOCK = 4;
export interface Man {
  key: number; name?: string; art: ReactNode; row: number; x: number; w: number; under?: ReactNode;
  /** dim: not part of this step. hot: the one it is about. gone: leaves the team. off: out of sight. */
  mood?: "dim" | "hot" | "gone" | "off"; mark?: "in" | "out"; arm?: "C" | "V"; warn?: string; say?: string; onClick?: () => void;
}
/** Everything one screen puts on the pitch. The pitch itself never leaves, so players walk from one screen to the next. */
export interface Scene {
  /** Changes when the words at the top are new, so they come in again. */
  id: string; title: string; sub: ReactNode; open?: () => void; tools?: ReactNode; step?: [now: number, of: number];
  men: Man[]; /** Stands in the dock instead of the substitutes. */ board?: ReactNode; /** The team breathes while something is being worked out. */ wait?: boolean; swipe?: (by: 1 | -1) => void; bar: BarProps;
}
export interface BarProps { tab: string; /** Shows the three tabs. Without them the blue button takes their room. */ tabs?: boolean; back?: () => void; more?: () => void; light?: boolean; go: { text: string; icon?: IconName; onClick?: () => void; to?: string; form?: string; off?: boolean; say?: string } }

/** Puts a team on the pitch. `look` adds what a screen has to say about each player, and `away` are players on their way out of sight. The order in the page never changes, so a player who moves keeps his element and glides. */
export function useMen() {
  const { player } = useApp();
  return (xi: number[], bench: number[], look: (id: number, on: boolean) => Partial<Man>, away: number[] = []): Man[] => {
    const at = formation(xi, (i) => player(i).pos), make = (id: number, spot: { row: number; x: number; w: number }, on: boolean): Man => { const p = player(id); return { key: id, name: p.name, art: <Shirt id={id} />, warn: flagged(p) ? status(p) : undefined, onClick: () => nav({ player: id }), ...spot, ...look(id, on) }; };
    return [...xi.map((id) => make(id, at.get(id)!, true)), ...bench.map((id, j) => make(id, { row: DOCK, x: 50 + (j - (bench.length - 1) / 2) * (98 / bench.length), w: 98 / bench.length }, false)), ...away.filter((id) => !xi.includes(id) && !bench.includes(id)).map((id): Man => ({ ...make(id, { row: DOCK, x: 50, w: 25 }, false), mood: "off", ...look(id, false) }))].sort((a, b) => player(a.key).pos - player(b.key).pos || a.key - b.key);
  };
}
/** Shirts nobody wears yet, for the moments before there is a team. */
export const EMPTY_PITCH = (art: ReactNode): Man[] => { const ids = Array.from({ length: 11 }, (_, i) => i), at = formation(ids, (i) => (i < 1 ? 1 : i < 5 ? 2 : i < 9 ? 3 : 4)); return ids.map((i) => ({ key: -1 - i, art, mood: "dim", ...at.get(i)! })); };

function Player({ m, i }: { m: Man; i: number }) {
  return <li className={`man${m.row === DOCK ? " sub" : ""}${m.mood ? ` ${m.mood}` : ""}`} style={{ "--x": m.x, "--row": m.row, "--w": m.w, "--i": i } as CSSProperties} aria-hidden={m.name ? undefined : true}>{m.name ? <button type="button" disabled={!m.onClick || m.mood === "dim" || m.mood === "off"} onClick={m.onClick}><Body m={m} /></button> : <span className="nobody"><Body m={m} /></span>}</li>;
}
const Body = ({ m }: { m: Omit<Man, "row" | "x" | "w" | "key"> }) => <><span className="body">{m.art}{m.mark ? <i className={`tag ${m.mark === "in" ? "up" : "down"}`} key={m.mark}><Icon name={m.mark === "in" ? "up" : "down"} label={m.mark === "in" ? "Comes in" : "Goes out"} /></i> : m.arm && <i className={`tag ${m.arm}`} key={m.arm} role="img" aria-label={m.arm === "C" ? "Captain" : "Vice-captain"}>{m.arm}</i>}{m.warn && <i className="tag warn" role="img" aria-label={m.warn}>!</i>}</span>{m.name && <Name text={m.name} />}{m.under && <span className="under">{m.under}</span>}{m.say && <span className="sr">{m.say}</span>}</>;
/** A name that gets a little smaller before it is ever cut off. */
export const Name = ({ text }: { text: string }) => <b style={{ "--len": ems(text, -0.02) } as CSSProperties}>{text}</b>;
/** A player shown a second time, inside the dock's board. */
export function Copy({ id, ...m }: { id: number; under?: ReactNode; mark?: "in" | "out"; arm?: "C" | "V" }) { const { player } = useApp(); return <button type="button" className="copy" onClick={() => nav({ player: id })}><Body m={{ ...m, name: player(id).name, art: <Shirt id={id} /> }} /></button>; }

const LINES = <div className="ground" aria-hidden="true"><div className="mow" /><div className="chalk"><i className="edge" /><i className="six" /><i className="area" /><i className="arc" /><i className="half" /><i className="ring" /><i className="spot" /></div></div>;
/** The whole screen: the grass, the team in formation, the substitutes in the dock, and one bar at the bottom. */
export function Stage({ scene: c, children }: { scene: Scene; children?: ReactNode }) {
  const from = useRef<{ x: number; y: number } | null>(null), down = (e: Point) => { from.current = c.swipe ? { x: e.clientX, y: e.clientY } : null; };
  const up = (e: Point) => { const f = from.current; from.current = null; if (!f) return; const dx = e.clientX - f.x; if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - f.y)) c.swipe?.(dx < 0 ? 1 : -1); };
  return <main className={`stage${c.wait ? " wait" : ""}`} style={{ "--len": ems(c.title, -0.045) + (c.open ? 0.8 : 0) } as CSSProperties} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { from.current = null; }}>{LINES}{(c.board || c.men.some((m) => m.row === DOCK)) && <div className="dock">{c.board && <div className="board" key={c.id}>{c.board}</div>}</div>}
    <ul className="team" aria-label="Your team">{c.men.map((m, i) => <Player key={m.key} m={m} i={i} />)}</ul>{children}
    <header className="sign">{c.step && <div className="prog" role="img" aria-label={`Step ${c.step[0] + 1} of ${c.step[1]}`}>{Array.from({ length: c.step[1] }, (_, i) => <i key={i} className={i <= c.step![0] ? "on" : ""} />)}</div>}<div className="says"><h1 tabIndex={-1} key={c.title}>{c.open ? <button type="button" onClick={c.open}>{c.title}<Icon name="go" /></button> : c.title}</h1><p key={c.id} style={typeof c.sub === "string" ? ({ "--sub-len": ems(c.sub, -0.02) } as CSSProperties) : undefined}>{c.sub}</p></div>{c.tools && <div className="tools">{c.tools}</div>}</header>
    <Bar {...c.bar} /></main>;
}
/** The bottom row. The tabs shrink into a back button and the blue button grows, but it stays where the thumb expects it. */
function Bar({ tab, tabs, back, more, light, go }: BarProps) {
  const inside = <span>{go.text}{go.icon && <Icon name={go.icon} />}{go.say && <span className="sr">{go.say}</span>}</span>, name = "go press";
  return <div className={`bar${tabs ? " tabbed" : back ? " back" : ""}${more ? " more" : ""}${light ? " light" : ""}`}><Tabs tab={tab} />{back && <button type="button" className="round side press" aria-label="Back" onClick={back}><Icon name="back" /></button>}
    {go.to ? <a className={name} href={go.to} target="_blank" rel="noopener noreferrer" onClick={go.onClick}>{inside}</a> : <button type={go.form ? "submit" : "button"} form={go.form} className={name} onClick={go.onClick} disabled={go.off}>{inside}</button>}{more && <button type="button" className="round side end press" aria-label="More" onClick={more}><Icon name="dots" /></button>}</div>;
}
/** A round glass button at the top of the screen. */
export const Round = ({ icon, label, onClick, count }: { icon: IconName; label: string; onClick: () => void; count?: number }) => <button type="button" className="round press" aria-label={label} onClick={onClick}><Icon name={icon} />{!!count && <em>{count}</em>}</button>;
