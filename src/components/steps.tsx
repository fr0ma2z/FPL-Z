"use client";
import { useEffect, useState, type ReactNode } from "react";
import { MIN_GAIN } from "@/lib/advice";
import { carryOut, settled, swaps, undo, untouched, worth, type Answer } from "@/lib/answer";
import { remind } from "@/lib/calendar";
import { settle } from "@/lib/formation";
import { Door, Fx, list, plural, signed, word } from "./bits";
import { nav, shut } from "./nav";
import { Copy, Round, useMen, type BarProps, type Man, type Scene } from "./pitch";
import { Sheet, Title } from "./shell";
import { useApp } from "./state";
import { at as asOf, useAnswer, useWork } from "./work";

const FPL = "https://fantasy.premierleague.com/transfers";
interface Step { name: string; title: string; sub: string; men: Man[]; board?: ReactNode }
/** The answer, one decision at a time on the same pitch: the transfer, the captain, the line-up, then the team to copy into FPL. */
export function useSteps(open: boolean): { scene: Scene; more: ReactNode } | null {
  const { s, m, player, xp, time, refresh, busy, setM, setLog } = useApp(), a = useAnswer(), men = useMen(), made = (m.recent ?? []).filter((x) => x.was).length;
  const fresh = { open, made, k: 0, r: null as Answer | null, went: false }, [st, set] = useState(fresh), [moved, setMoved] = useState(-1), [note, setNote] = useState("");
  // The answer stays as it was when the steps were opened, so new data in the background cannot change it half way. A transfer added by hand starts them again.
  if (st.open !== open || st.made !== made) { set(fresh); setMoved(-1); setNote(""); } else if (open && !st.r && a.state === "ready") set({ ...st, r: a.r });
  const { r, k, went } = st, go = (k: number) => set({ ...st, k }), l = r?.lineup, name = (i: number) => player(i).name, at = (i: number) => xp(i, r?.gw);
  useWork("over", open && r?.advice.top ? { m, now: asOf(s), move: r.advice.top.move } : null); // ready by the time someone asks how sure it is
  const pos = (i: number) => player(i).pos, next = (id: number) => <Fx team={player(id).team} gw={r!.gw} />, pairs = r ? swaps(r, at) : [], steps: Step[] = [];
  const was = r?.was ?? l, xi = l && was ? settle(was.xi, l.xi, pos) : [], cap = !!r?.was && r.was.captain !== l!.captain, news = [...pairs, ...(r?.first ?? [])].map((x) => x.in);
  // The line-up step shows the team as it was for a moment, so the eye can follow who goes where.
  const swapping = pairs.length > 0 && k === (r?.done && !cap ? 0 : r?.done ? 1 : 2);
  useEffect(() => { if (!open || !swapping || moved === k) return; const t = setTimeout(() => setMoved(k), 620); return () => clearTimeout(t); }, [open, swapping, k, moved]);
  if (!open) return null;

  const close = <Round icon="x" label="Close" onClick={() => shut("over")} />, bar = (go: BarProps["go"], back?: () => void): BarProps => ({ tab: "today", go, back });
  if (!r || !l || !was) {
    const stop = a.state === "blocked", held = m.picked?.lineup;
    return { more: null, scene: { id: `steps ${a.state}`, title: stop ? "No advice right now" : a.state === "none" ? "Load your team first" : "Working it out", sub: stop ? a.why[0] : a.state === "none" ? "Then the best move appears here" : "Comparing every transfer you can make", tools: close, wait: a.state === "busy", men: held ? men(held.xi, held.bench, () => ({})) : [], bar: bar(stop ? { text: busy ? "Refreshing" : "Refresh", onClick: refresh, off: busy } : { text: a.state === "none" ? "Close" : "One moment", off: a.state !== "none", onClick: () => shut("over") }) } };
  }
  const { top, decision: d } = r.advice, sum = (i: number) => r.gws.reduce((t, g) => t + xp(i, g), 0), pts = (i: number) => <span className="q">{plural(Math.round(sum(i)), "point")}</span>, sold = r.first.map((x) => x.out), gone = (id: number): Partial<Man> | null => (sold.includes(id) ? { x: 17, w: 32 } : null);
  const why = (big: string, small: string) => <button type="button" className="gain press" onClick={() => nav({ sheet: "why" })}><strong className="num">{big}</strong><span>{small}</span><span className="sr">How sure is this?</span></button>;
  if (r.act && top) {
    const { out, in: inn } = top.move, on = was.xi.includes(inn);
    steps.push({ name: "transfer", title: `Buy ${name(inn)}`, sub: `Sell ${name(out)}${d.wait_for ? ` when ${d.wait_for}` : ` before ${time(s.deadline, "day")}`}`,
      men: men(was.xi, was.bench, (id, up) => (id === out ? { x: 17, w: 32, mood: "gone", mark: "out", under: pts(out) } : id === inn ? { mood: up ? "hot" : "off", mark: "in", under: next(id) } : { mood: !up ? "off" : on ? "dim" : undefined, under: next(id) }), sold),
      board: <div className="swap"><span />{why(signed(top.net, 0), `points ${r.gws.length > 1 ? `over ${word(r.gws.length)} gameweeks` : "next gameweek"}${top.hit ? `, after the ${top.hit}-point cost` : ""}`)}<Copy id={inn} under={pts(inn)} /></div> });
  } else if (!r.done) {
    const n = Math.min(s.rules.maxFree, m.free + 1);
    steps.push({ name: "transfer", title: m.free ? "Save your transfer" : "Make no transfer", sub: `You will have ${n} free ${n === 1 ? "transfer" : "transfers"} next week`, men: men(was.xi, was.bench, (id, up) => ({ mood: !up && top ? "off" : undefined, under: next(id) })),
      board: top ? <div className="swap"><Copy id={top.move.out} under={pts(top.move.out)} />{why(signed(top.net), m.free ? "points is too little to act on" : `points, after the ${top.hit}-point cost`)}<Copy id={top.move.in} under={pts(top.move.in)} /></div> : undefined });
  }
  if (!r.done || cap) {
    const C = l.captain, tops = [C, ...[...l.xi].filter((i) => i !== C).sort((x, y) => at(y) - at(x)).slice(0, 2)], close = at(tops[0]) - at(tops[1]) < MIN_GAIN, squad = was.xi.includes(C) ? was : { xi, bench: l.bench };
    steps.push({ name: "captain", title: `Captain ${name(C)}`, sub: r.was && !cap ? "Already your captain" : close ? `Just ahead of ${name(tops[1])}` : r.was ? `Instead of ${name(r.was.captain)}` : "The most points expected in your team", men: men(squad.xi, squad.bench, (id, up) => gone(id) ?? { mood: !up ? "off" : id === C ? "hot" : "dim", arm: id === C ? "C" : undefined, under: next(id) }, sold),
      board: <div className="tops">{tops.map((i) => <Copy key={i} id={i} arm={i === C ? "C" : undefined} under={<span className="q">{at(i).toFixed(1)} points</span>} />)}</div> });
  }
  if (pairs.length) {
    const up = pairs.map((x) => x.in), down = pairs.map((x) => x.out), done = moved === steps.length, [on, off] = done ? [xi, l.bench] : [was.xi, was.bench];
    steps.push({ name: "line-up", title: pairs.length === 1 ? `Start ${name(up[0])}` : `Start these ${word(pairs.length)}`, sub: `For ${list(down.map(name))}`, men: men(on, off, (id, first) => gone(id) ?? { mood: !first ? undefined : up.includes(id) ? "hot" : down.includes(id) ? undefined : "dim", mark: !done ? undefined : up.includes(id) ? "in" : down.includes(id) ? "out" : undefined, arm: id === l.captain ? "C" : undefined, under: next(id) }, sold) });
  }
  const last = steps.length, step = steps[k], swipe = (by: 1 | -1) => { if (k + by >= 0 && k + by <= last) go(k + by); };
  if (step) return { more: null, scene: { id: `step ${k}`, title: step.title, sub: step.sub, tools: close, step: [k, last + 1], men: step.men, board: step.board, swipe, bar: bar({ text: steps[k + 1] ? `Next: ${steps[k + 1].name}` : "See your team", onClick: () => go(k + 1) }, k ? () => go(k - 1) : undefined) } };

  // The finished team. FPL does not let other apps change a team, so the person copies it and says when it is done.
  const mine = m.set?.gw === r.gw && [...m.set.lineup.xi].sort().join() === [...l.xi].sort().join() && m.set.lineup.captain === l.captain, ready = mine || settled(r), total = Math.round(worth(l, at));
  const commit = () => {
    const id = crypto.randomUUID(), savedAt = new Date().toISOString(), old = untouched(r) ?? r.advice.hold!.lineups[r.gw], t = r.first[0], hit = t ? r.advice.top!.hit : 0;
    setLog((x) => [...x.filter((e) => e.id !== m.set?.log), { id, savedAt, gw: r.gw, verdict: "team", headline: [t ? `${name(t.out)} to ${name(t.in)}` : "", pairs.length ? plural(pairs.length, "lineup change") : "", cap ? `captain ${name(l.captain)}` : ""].filter(Boolean).join(", ") || "No change", out: t ? name(t.out) : null, in: t ? name(t.in) : null, hit, forecastNet: worth(l, at) - worth(old, at) - hit, source: s.forecast.version, hold: old, plan: l }]);
    setM((x) => carryOut(x, r, s, savedAt, id));
  };
  const text = [`My Gameweek ${r.gw} team`, r.first.length ? `Transfer: ${r.first.map((x) => `${name(x.out)} to ${name(x.in)}`).join(", ")}` : "No transfer", `Captain: ${name(l.captain)}`, `Starting: ${xi.map(name).join(", ")}`, "From FPL Z"].join("\n");
  const share = async () => { try { if (navigator.share) return void (await navigator.share({ text })); } catch (e) { if ((e as Error).name === "AbortError") return; } try { await navigator.clipboard.writeText(text); setNote("Copied"); } catch { setNote("Sharing is blocked in this browser"); } };
  const day = time(s.deadline, "day"), off = () => shut("sheet");
  return { scene: { id: `finish ${ready}`, title: ready ? "Your team is set" : `${total} points expected`, sub: ready ? `${total} points expected in Gameweek ${r.gw}` : `Copy this team into FPL by ${day}`, tools: close, step: last ? [last, last + 1] : undefined, swipe, men: men(xi, l.bench, (id) => gone(id) ?? { arm: id === l.captain ? "C" : id === l.vice ? "V" : undefined, mark: !ready && news.includes(id) ? "in" : undefined, under: next(id) }, sold),
      bar: { ...bar(ready ? { text: "Done", icon: "ok", onClick: () => shut("over") } : went ? { text: "I made these changes", onClick: commit } : { text: "Open FPL", to: FPL, onClick: () => setTimeout(() => set((x) => ({ ...x, went: true })), 400) }, last ? () => go(k - 1) : undefined), more: () => nav({ sheet: "more" }) } },
    more: <Sheet cap={<Title>Gameweek {r.gw} team</Title>}><nav aria-label="This team"><Door title="Share this team" sub={note || undefined} onClick={() => void share()} />{s.deadline && <Door title="Remind me before the deadline" sub="Two hours before, in your calendar" onClick={() => remind(s)} />}{mine ? <Door last title="I did not make these changes" onClick={() => { setLog((x) => x.filter((e) => e.id !== m.set?.log)); setM(undo); nav({ sheet: null, over: null }, true); }} /> : !ready && <Door last title="I already made these changes" onClick={() => { commit(); off(); }} />}</nav></Sheet> };
}
