"use client";
import { useLayoutEffect, useRef } from "react";
const ICON: Record<string, string> = { today: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Zm-3.800 8.800 2.600 2.600 5-5.400", team: "m9 4-5 2.500-2 5 3 1.300L6.500 11v9h11v-9l1.500 1.800 3-1.300-2-5L15 4c-.8 2.300-5.200 2.300-6 0Z", market: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13Zm4.800 11.300L20.500 20.500", planner: "M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Zm-1 4.500h16M8.500 3.500V7m7-3.500V7", clubs: "M12 3.500 5 6v5.500c0 4.300 2.800 7.300 7 9 4.200-1.700 7-4.700 7-9V6l-7-2.500Z" };
/** Bounce of the tab indicator. Response is how fast it moves, in seconds; damping under 1 overshoots, and lower is bouncier. */
const SPRING = { response: 0.42, damping: 0.58 };
/** The tab bar. A real spring moves the indicator, so a second tap mid-flight bends its path and keeps its speed. */
export function Tabs({ views, view, link, go }: { views: [string, string][]; view: string; link: (v: string) => string; go: (v: string) => void }) {
  const nav = useRef<HTMLElement>(null), blob = useRef<HTMLSpanElement>(null), st = useRef({ x: 0, w: 0, vx: 0, vw: 0, tx: 0, tw: 0, raf: 0, on: false });
  useLayoutEffect(() => {
    const n = nav.current!, b = blob.current!, q = st.current, k = (2 * Math.PI / SPRING.response) ** 2, c = 4 * Math.PI * SPRING.damping / SPRING.response;
    const draw = () => { const s = Math.min(Math.abs(q.vx) / 5000, 0.22); b.style.width = `${Math.max(0, q.w)}px`; b.style.transform = `translateX(${q.x}px) scale(${1 + s}, ${1 - s * 0.6})`; };
    const aim = (jump: boolean) => {
      const a = n.querySelector<HTMLElement>("[aria-current]"); if (!a?.offsetWidth) { b.style.opacity = "0"; q.on = false; return; }
      q.tx = a.offsetLeft; q.tw = a.offsetWidth; b.style.opacity = "1";
      if (jump || !q.on || matchMedia("(prefers-reduced-motion: reduce)").matches) { cancelAnimationFrame(q.raf); q.raf = 0; Object.assign(q, { x: q.tx, w: q.tw, vx: 0, vw: 0, on: true }); draw(); return; }
      if (q.raf) return; let last = performance.now();
      const step = (t: number) => {
        let dt = Math.min((t - last) / 1000, 0.05); last = t;
        // Small fixed steps keep the spring stable when a frame is late.
        while (dt > 0) { const h = Math.min(dt, 0.004); q.vx += (k * (q.tx - q.x) - c * q.vx) * h; q.x += q.vx * h; q.vw += (k * (q.tw - q.w) - c * q.vw) * h; q.w += q.vw * h; dt -= h; }
        const rest = Math.abs(q.vx) < 4 && Math.abs(q.tx - q.x) < 0.2 && Math.abs(q.tw - q.w) < 0.2; if (rest) { q.x = q.tx; q.w = q.tw; q.vx = q.vw = 0; q.raf = 0; } else q.raf = requestAnimationFrame(step); draw();
      };
      q.raf = requestAnimationFrame(step);
    };
    aim(false); const size = new ResizeObserver(() => { const a = n.querySelector<HTMLElement>("[aria-current]"); if (a && (a.offsetLeft !== q.tx || a.offsetWidth !== q.tw)) aim(true); }); size.observe(n); return () => size.disconnect();
  }, [view]);
  useLayoutEffect(() => { const q = st.current; return () => { cancelAnimationFrame(q.raf); q.raf = 0; q.on = false; }; }, []);
  return <nav className="nav" aria-label="Main" ref={nav}><span className="blob" ref={blob} aria-hidden="true" />{views.map(([v, t]) => <a key={v} className={ICON[v] ? undefined : "wide"} href={link(v)} aria-current={v === view ? "page" : undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(v); }}>{ICON[v] && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[v]} /></svg>}{t}</a>)}</nav>;
}
