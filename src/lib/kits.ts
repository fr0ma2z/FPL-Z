/** Plain shirts in club colours, as people know them: body, sleeves and, for striped clubs, the stripe. No crests or sponsors. */
export type Kit = [body: string, sleeves: string, stripe?: string];
const KITS: Record<string, Kit> = {
  ARS: ["#e01a22", "#ffffff"], AVL: ["#6d1034", "#9ac4e8"], BOU: ["#c8111f", "#1c1c1e", "#1c1c1e"], BRE: ["#ffffff", "#e0101c", "#e0101c"], BHA: ["#0b5cc2", "#0b5cc2", "#ffffff"], CHE: ["#1a3f98", "#1a3f98"], COV: ["#8fcbec", "#8fcbec"], CRY: ["#1b458f", "#1b458f", "#c4122e"],
  EVE: ["#12389a", "#12389a"], FUL: ["#ffffff", "#1c1c1e"], HUL: ["#f5a01b", "#1c1c1e", "#1c1c1e"], IPS: ["#2f59b0", "#ffffff"], LEE: ["#ffffff", "#ffffff"], LIV: ["#c8102e", "#c8102e"], MCI: ["#7dbde8", "#7dbde8"], MUN: ["#da291c", "#da291c"],
  NEW: ["#1d1d1f", "#1d1d1f", "#ffffff"], NFO: ["#d5121e", "#d5121e"], TOT: ["#ffffff", "#19254f"], SUN: ["#ffffff", "#e3132b", "#e3132b"], BUR: ["#6c1d45", "#99d6ea"], WHU: ["#7a263a", "#8fc7ea"], WOL: ["#fdb913", "#1c1c1e"], LEI: ["#1450a5", "#1450a5"], SOU: ["#ffffff", "#d71920", "#d71920"], SHU: ["#ffffff", "#ee2737", "#ee2737"], LUT: ["#f78f1e", "#1c1c1e"], MID: ["#e21b22", "#ffffff"], WBA: ["#ffffff", "#122f67", "#122f67"], NOR: ["#fff200", "#00a650"],
};
export const kit = (short: string): Kit | null => KITS[short] ?? null;
export const KEEPER: Kit = ["#f4c63d", "#f4c63d"];
/** How light a colour looks, from 0 to 1. */
const light = (hex: string) => [0.2126, 0.7152, 0.0722].reduce((a, w, i) => a + w * (parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255) ** 2.2, 0);
/** The collar takes the sleeve colour. A shirt of one dark colour gets a white one, so the neck stays readable at the size of a thumbnail. */
export const collar = ([body, sleeves]: Kit): string => (sleeves !== body ? sleeves : light(body) < 0.6 ? "#ffffff" : body);
