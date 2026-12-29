/** True in the packaged test page, which has a saved copy of FPL data and no server. */
export const PREVIEW = process.env.NEXT_PUBLIC_PREVIEW === "1";
type Host = { claude?: { use: (n: string) => Promise<{ save: (f: { filename: string; data: Blob }) => Promise<unknown> } | null> } };
/** Offers a generated file. The test page runs in a frame that blocks normal downloads, so it asks the host instead. */
export async function saveFile(name: string, type: string, text: string) {
  const data = new Blob([text], { type });
  if (PREVIEW) { try { await (await (window as Host).claude?.use("downloads"))?.save({ filename: name, data }); } catch { /* the viewer declined */ } return; }
  const u = URL.createObjectURL(data), a = document.createElement("a"); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u);
}
