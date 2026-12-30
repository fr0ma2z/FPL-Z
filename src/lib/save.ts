/** Offers a generated file as a download. */
export async function saveFile(name: string, type: string, text: string) {
  const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement("a"); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u);
}
