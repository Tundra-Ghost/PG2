/**
 * Diagonal stripes for one square, as line segments in the square's own coordinates
 * (0 to `cell`). `slope` 1 runs like "/", -1 like "\". Each segment is clipped to the
 * square inset by `pad`, so a line `pad * 2` wide stays inside its square and never
 * pokes into the next one.
 */
export function stripeSegments(cell: number, spacing: number, slope: 1 | -1, pad = 0): [number, number, number, number][] {
  const lo = pad;
  const hi = cell - pad;
  const segments: [number, number, number, number][] = [];
  for (let c = -cell; c < cell * 2; c += spacing) {
    // The line is v = c - t for "/" and v = t + c - cell for "\". Keep the part where
    // both t and v are in [lo, hi].
    const v = (t: number) => (slope === 1 ? c - t : t + c - cell);
    const [a, b] = slope === 1 ? [c - hi, c - lo] : [lo - (c - cell), hi - (c - cell)];
    const t0 = Math.max(lo, a);
    const t1 = Math.min(hi, b);
    if (t1 - t0 > 0.5) segments.push([t0, v(t0), t1, v(t1)]);
  }
  return segments;
}
