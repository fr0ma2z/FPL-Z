/** Plain shirts in club colours, as people know them: body, sleeves and, for striped clubs, the stripe. No crests or sponsors. */
export type Kit = [body: string, sleeves: string, stripe?: string];
const KITS: Record<string, Kit> = {
  ARS: ["#e2131d", "#ffffff"], AVL: ["#6d1034", "#9ac4e8"], BOU: ["#d3101f", "#1c1c1e", "#1c1c1e"], BRE: ["#ffffff", "#e30613", "#e30613"], BHA: ["#0a57b8", "#0a57b8", "#ffffff"], CHE: ["#1a3f98", "#1a3f98"], COV: ["#8fcbec", "#8fcbec"], CRY: ["#1b458f", "#1b458f", "#c4122e"],
  EVE: ["#12389a", "#12389a"], FUL: ["#ffffff", "#1c1c1e"], HUL: ["#f5a01b", "#1c1c1e", "#1c1c1e"], IPS: ["#2f59b0", "#ffffff"], LEE: ["#ffffff", "#ffffff"], LIV: ["#c8102e", "#c8102e"], MCI: ["#79b7e2", "#79b7e2"], MUN: ["#da291c", "#da291c"],
  NEW: ["#1f1f21", "#1f1f21", "#ffffff"], NFO: ["#d5121e", "#d5121e"], TOT: ["#ffffff", "#19254f"], SUN: ["#ffffff", "#e3132b", "#e3132b"], BUR: ["#6c1d45", "#99d6ea"], WHU: ["#7a263a", "#8fc7ea"], WOL: ["#fdb913", "#1c1c1e"], LEI: ["#1450a5", "#1450a5"], SOU: ["#ffffff", "#d71920", "#d71920"], SHU: ["#ffffff", "#ee2737", "#ee2737"], LUT: ["#f78f1e", "#1c1c1e"], MID: ["#e21b22", "#ffffff"], WBA: ["#ffffff", "#122f67", "#122f67"], NOR: ["#fff200", "#00a650"],
};
export const kit = (short: string): Kit | null => KITS[short] ?? null;
export const KEEPER: Kit = ["#f2c84b", "#f2c84b"];
