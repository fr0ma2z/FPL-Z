"use client";
import { useEffect, useState } from "react";
import type { Manager } from "@/lib/decision";
import { chipsLeft } from "@/lib/normalize";
import type { ChipName, Snapshot } from "@/lib/types";
import type { EntryImport } from "@/server/fpl";
import { parseEntry } from "@/lib/entry";
import { OFFLINE, useApp } from "./state";

/** What FPL shows is the team at the last deadline. Transfers the person has added since then are kept, because FPL will not show them until the next one. */
const ahead = (o: Manager, entry: number, s: Snapshot) => o.entry === entry && (o.set?.gw === s.nextGw || (o.recent ?? []).some((t) => t.was && t.gw === s.nextGw));
const imported = (x: EntryImport, entry: number, s: Snapshot) => (o: Manager): Manager => ahead(o, entry, s) ? { ...o, gw: s.currentGw ?? x.gw, picked: x.picked ?? undefined, season: x.season ?? undefined } : ({ ...o, squad: x.squad.map(({ id, sell }) => ({ id, sell })), bank: x.bank ?? 0, free: x.free ?? 1, made: 0, chips: (x.chips as ChipName[] | null) ?? (s.nextGw ? chipsLeft(s.chips, [], s.nextGw) : []), confirmed: false, locks: o.locks.filter((i) => x.squad.some((q) => q.id === i)), origin: `Public picks from Gameweek ${x.gw}${x.freeHitSkipped ? ", before your Free Hit" : ""}`, entry, gw: s.currentGw ?? x.gw, recent: x.recent ?? [], picked: x.picked ?? undefined, season: x.season ?? undefined, set: undefined });
async function fetchTeam(id: number): Promise<EntryImport> {
  let r: Response; try { r = await fetch(`/api/entry/${id}`); } catch { throw new Error(OFFLINE); }
  const j = await r.json(); if (!r.ok) throw new Error(r.status === 404 ? "FPL has no public team with that number, or it has no picks yet." : j.error); return j as EntryImport;
}
/** Loads a team from a pasted link or number. */
export function useImport() {
  const { s, setM } = useApp(), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const load = async (text: string): Promise<boolean> => {
    const e = parseEntry(text); if ("error" in e) { setErr(e.error); return false; } setErr(""); setBusy(true);
    try { setM(imported(await fetchTeam(e.id), e.id, s)); return true; } catch (x) { setErr(x instanceof Error ? x.message : "The team did not load."); return false; } finally { setBusy(false); }
  };
  return { load, busy, err, clear: () => setErr("") };
}
/** Fetches the saved team again by itself when FPL has published a new gameweek, or when it was saved before transfers and points were read. */
export function useSync(): string {
  const { s, m, setM, mode } = useApp(), [err, setErr] = useState(""), late = m.gw != null && s.currentGw != null && s.currentGw > m.gw, thin = !m.picked || !m.season, id = mode === "live" ? m.entry : undefined, want = id != null && (late || thin);
  useEffect(() => {
    if (!want) return; let on = true;
    void fetchTeam(id!).then((x) => { if (!on) return; setErr(""); setM((o) => (late || !o.confirmed ? imported(x, id!, s)(o) : { ...o, recent: ahead(o, id!, s) ? o.recent : (x.recent ?? []), picked: x.picked ?? undefined, season: x.season ?? undefined })); }, () => { if (on && late) setErr(`FPL has not opened the Gameweek ${s.currentGw} teams yet. This is your Gameweek ${m.gw} team.`); });
    return () => { on = false; };
  }, [want, s.asOf]); // eslint-disable-line react-hooks/exhaustive-deps -- tries once for each new copy of the data
  return late ? err : "";
}
