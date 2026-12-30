/** How thickly points lie on a grid of w by h cells, from 0 to 1 at the busiest cell. Every point spreads over the cells within reach. */
export function density(points: readonly (readonly [x: number, y: number])[], w: number, h: number, reach: number): Float32Array {
  const out = new Float32Array(w * h); let top = 0;
  for (const [px, py] of points) for (let y = Math.max(0, Math.ceil(py - reach)); y <= Math.min(h - 1, py + reach); y++) for (let x = Math.max(0, Math.ceil(px - reach)); x <= Math.min(w - 1, px + reach); x++) {
    const d = ((x - px) ** 2 + (y - py) ** 2) / reach ** 2; if (d < 1) top = Math.max(top, (out[y * w + x] += (1 - d) ** 2));
  }
  return top ? out.map((v) => v / top) : out;
}
