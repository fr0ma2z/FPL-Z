/** Reads an FPL team ID from a pasted link or a plain number. */
export function parseEntry(text: string): { id: number } | { error: string } {
  const t = text.trim(); if (!t) return { error: "Paste your FPL team link." };
  const m = /^(\d{1,10})$/.exec(t) ?? /(?:^|\/)entry\/(\d{1,10})(?:[/?#]|$)/i.exec(t), id = m ? Number(m[1]) : 0;
  if (id > 0) return { id };
  if (/my-team|\/transfers/i.test(t)) return { error: "That page has no team number in its address. Open the Points page on the FPL site and copy that link." };
  if (/leagues?\//i.test(t)) return { error: "That is a league link. Open the Points page on the FPL site and copy that link." };
  return { error: "No team number found. The link looks like fantasy.premierleague.com/entry/123456/event/18." };
}
