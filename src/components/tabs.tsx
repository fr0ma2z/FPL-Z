"use client";
import { useLayoutEffect, useRef } from "react";
import { href, nav, TABS } from "./nav";
import { Icon } from "./shell";
/** Bounce of the tab indicator. Response is how fast it moves, in seconds; damping under 1 overshoots, and lower is bouncier. */
const SPRING = { response: 0.42, damping: 0.58 };
/** The tab bar. A real spring moves the indicator, so a second tap mid-flight bends its path and keeps its speed. */
export function Tabs({ tab }: { tab: string }) {
  const bar = useRef<HTMLElement>(null), blob = useRef<HTMLSpanElement>(null), st = useRef({ x: 0, w: 0, vx: 0, vw: 0, tx: 0, tw: 0, raf: 0, on: false });
  useLayoutEffect(() => {
    const n = bar.current!, b = blob.current!, q = st.current, k = (2 * Math.PI / SPRING.response) ** 2, c = 4 * Math.PI * SPRING.damping / SPRING.response;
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
  }, [tab]);
  useLayoutEffect(() => { const q = st.current; return () => { cancelAnimationFrame(q.raf); q.raf = 0; q.on = false; }; }, []);
  return <nav className="tabs" aria-label="Main" ref={bar}><span className="blob" ref={blob} aria-hidden="true" />{TABS.map(([v, t]) => <a key={v} href={typeof location === "undefined" ? "?" : href({ view: v, over: null, sheet: null, player: null })} aria-current={v === tab ? "page" : undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (v !== tab) nav({ view: v }); }}><Icon name={v as "today"} />{t}</a>)}</nav>;
}
