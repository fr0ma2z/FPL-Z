import { saveFile } from "./save";
import type { Snapshot } from "./types";

/** A calendar entry for the next deadline, with an alert two hours before it. */
export function deadlineFile(s: Snapshot, now = new Date()) {
  const d = new Date(s.deadline!), z = (x: Date) => x.toISOString().replace(/[-:]|\.\d{3}/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//FPL Z//EN", "BEGIN:VEVENT", `UID:fplz-${s.season}-${s.nextGw}@fplz`, `DTSTAMP:${z(now)}`, `DTSTART:${z(d)}`, `DTEND:${z(new Date(+d + 6e5))}`, `SUMMARY:FPL deadline GW${s.nextGw}`, "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:FPL deadline in two hours", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
export const remind = (s: Snapshot) => void saveFile(`fpl-gw${s.nextGw}.ics`, "text/calendar", deadlineFile(s));
