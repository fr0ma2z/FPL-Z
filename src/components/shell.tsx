"use client";
import { createContext, use, useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as Drag, type ReactNode } from "react";
import { nav } from "./nav";

const PATH = {
  go: "m9 5 7 7-7 7", back: "m15 5-7 7 7 7", x: "m6 6 12 12M18 6 6 18", ok: "m5 12.5 4.5 4.5L19 7.5", arrow: "M4 12h15m-6-6 6 6-6 6", same: "M5 9.500h14M5 14.500h14", more: "M5 8.500h14M5 15.500h14", sort: "M4 7h16M7 12h10M10 17h4", scale: "M12 4v16M7 20h10M4.500 7h15M4.500 7 2 13.500a2.700 2.700 0 0 0 5 0L4.500 7Zm15 0L17 13.500a2.700 2.700 0 0 0 5 0L19.500 7Z", wait: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Zm0 4V12l3 2",
  today: "m9 4-5 2.500-2 5 3 1.300L6.500 11v9h11v-9l1.500 1.800 3-1.300-2-5L15 4c-.8 2.300-5.200 2.300-6 0Z", market: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13Zm4.800 11.300L20.500 20.500", planner: "M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Zm-1 4.500h16M8.500 3.500V7m7-3.500V7",
};
export const Icon = ({ name, label }: { name: keyof typeof PATH; label?: string }) => <svg className="icon" viewBox="0 0 24 24" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}><path d={PATH[name]} /></svg>;
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The round button that opens everything that is not one of the three tabs. */
export const Menu = () => <button type="button" className="round press" aria-label="Menu" onClick={() => nav({ sheet: "menu" })}><Icon name="more" /></button>;
/** Gray on top, the list in white, one blue button. */
export function Screen({ title, tools, hero, children, act }: { title: string; tools?: ReactNode; hero: ReactNode; children: ReactNode; act: ReactNode }) {
  return <main className="screen"><header className="hero dark"><div className="top"><h1>{title}</h1>{tools}<Menu /></div>{hero}</header><div className="rows">{children}</div><div className="foot">{act}</div></main>;
}
interface Blue { children: ReactNode; sub?: ReactNode; onClick?: () => void; to?: string; disabled?: boolean; mid?: boolean; type?: "button" | "submit"; form?: string }
/** The blue button. One on each screen, and it is always the next thing to do. */
export function Act({ children, sub, onClick, to, disabled, mid, type = "button", form }: Blue) {
  const inside = <><span><b>{children}</b>{sub && <small>{sub}</small>}</span>{!mid && <Icon name="go" />}</>, name = `act press${mid ? " mid" : ""}`;
  return to ? <a className={name} href={to} target="_blank" rel="noopener noreferrer" onClick={onClick}>{inside}</a> : <button type={type} form={form} className={name} onClick={onClick} disabled={disabled}>{inside}</button>;
}

/** A layer over the screen. Its last content stays until it has slid away, whichever way it was closed. */
const Layer = createContext<{ leaving: boolean; close: () => void }>({ leaving: false, close: () => {} });
export const useLayer = () => use(Layer);
export function Slot<T extends string | number>({ value, close, children }: { value: T | null; close: () => void; children: (v: T) => ReactNode }) {
  const [kept, keep] = useState(value), leaving = value == null && kept != null; if (value != null && kept !== value) keep(value);
  useEffect(() => { if (!leaving) return; const t = setTimeout(() => keep(null), calm() ? 0 : 290); return () => clearTimeout(t); }, [leaving]);
  return kept == null ? null : <Layer key={kept} value={{ leaving, close }}>{children(kept)}</Layer>;
}
/** A native modal dialog, so focus, the Escape key and the page behind it are the browser's job. */
export function useDialog() {
  const { leaving, close } = useLayer(), ref = useRef<HTMLDialogElement>(null), asked = useRef(0);
  const shut = useCallback(() => { if (performance.now() - asked.current < 600) return; asked.current = performance.now(); close(); }, [close]);
  // Closing it before it leaves the page is what sends focus back to the button that opened it.
  useLayoutEffect(() => { const d = ref.current!; d.showModal(); d.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true }); return () => d.close(); }, []);
  return { shut, ref, props: { "data-closing": leaving || undefined, onCancel: (e: React.SyntheticEvent) => { if (e.target !== e.currentTarget) return; e.preventDefault(); shut(); }, onClose: (e: React.SyntheticEvent) => { if (e.target === e.currentTarget && !ref.current?.open) shut(); }, onClick: (e: React.MouseEvent) => { if (e.target === e.currentTarget) shut(); } } };
}
export function Sheet({ cap, children, act, tall, wide, step }: { cap: ReactNode; children: ReactNode; act?: ReactNode; tall?: boolean; wide?: boolean; /** Changes when the sheet moves on to its next question, which then starts from the top. */ step?: string }) {
  const { shut, ref, props } = useDialog(), y = useRef<{ from: number; at: number; dy: number } | null>(null), seen = useRef(step);
  useEffect(() => { if (seen.current === step) return; seen.current = step; ref.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true }); }, [step, ref]);
  // The gray cap can be pulled down to close, with the sheet under the finger all the way.
  const down = (e: Drag) => { if (e.button || matchMedia("(min-width: 900px)").matches || (e.target as Element).closest("button, a, input, select")) return; y.current = { from: e.clientY, at: e.timeStamp, dy: 0 }; const d = ref.current!; d.style.animation = "none"; d.style.transition = "none"; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: Drag) => { if (!y.current) return; const dy = (y.current.dy = e.clientY - y.current.from); ref.current!.style.transform = `translateY(${dy > 0 ? dy : dy / 6}px)`; };
  const up = (e: Drag) => {
    if (!y.current) return; const { dy, at } = y.current, d = ref.current!, fast = dy / Math.max(1, e.timeStamp - at) > 0.6; y.current = null; d.style.transition = `transform ${calm() ? 0 : 0.3}s var(--soft)`;
    if (dy > 110 || (fast && dy > 24)) { d.style.transform = "translateY(100%)"; shut(); } else d.style.transform = "";
  };
  return <dialog ref={ref} className={`sheet${tall ? " tall" : ""}${wide ? " wide" : ""}`} aria-labelledby="sheet-title" {...props}>
    <header className="cap dark" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>{cap}<button type="button" className="round press" aria-label="Close" onClick={shut}><Icon name="x" /></button></header>
    <div className="in" key={step}>{children}</div><div className="do">{act ?? <Act mid onClick={shut}>Done</Act>}</div></dialog>;
}
/** The heading of a sheet. It takes focus when the sheet opens, so a screen reader starts there. */
export const Title = ({ children }: { children: ReactNode }) => <h1 id="sheet-title" tabIndex={-1}>{children}</h1>;
