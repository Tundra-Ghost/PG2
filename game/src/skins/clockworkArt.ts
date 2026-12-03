/**
 * The Clockwork Set (Tower 2 reward): every piece is a wind-up automaton from
 * the Clocktower. Each keeps the classic silhouette (docs/progression.md 3.1):
 * the King's cross, the Queen's crown points, the Rook's battlements, the
 * Bishop's mitre, the Knight's head and the Pawn's round top. Brass details
 * (gears, clock faces, rivets, a winding key) use the accent colour, which
 * stands clear of the outline on both sides. Same 48x48 grid and colour
 * variables as the classic set.
 */

const OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
const FILL = 'style="fill:var(--pc-fill)"';
const ACCENT = 'style="fill:var(--pc-accent,var(--pc-fill))"';
const INK = 'style="fill:currentColor"';

/** A small gear centred on (cx, cy). */
function gear(cx: number, cy: number, r: number, teeth = 8): string {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    for (const [da, rad] of [[-0.25, r], [-0.15, r + 1.4], [0.15, r + 1.4], [0.25, r]] as const) {
      const ang = a + da * step;
      pts.push(`${(cx + rad * Math.cos(ang)).toFixed(1)} ${(cy + rad * Math.sin(ang)).toFixed(1)}`);
    }
  }
  return `<path ${ACCENT} stroke-width="1.2" d="M${pts.join('L')}Z"/><circle ${INK} stroke="none" cx="${cx}" cy="${cy}" r="${(r * 0.35).toFixed(1)}"/>`;
}

/** A tiny clock face with hands at ten to two. */
function clock(cx: number, cy: number, r: number): string {
  return `<circle ${ACCENT} stroke-width="1.3" cx="${cx}" cy="${cy}" r="${r}"/><path stroke-width="1.1" d="M${cx} ${cy}L${cx - r * 0.5} ${cy - r * 0.45}M${cx} ${cy}L${cx + r * 0.55} ${cy - r * 0.35}"/>`;
}

/** Rivets along a line. */
function rivets(points: [number, number][]): string {
  return points.map(([x, y]) => `<circle ${INK} stroke="none" cx="${x}" cy="${y}" r="0.75"/>`).join('');
}

/** The base: a plinth with gear teeth along its foot. */
const BASE = [
  `<path ${FILL} d="M10 43.5L38 43.5L38 40.5C38 39.4 37.2 38.6 36 38.6L12 38.6C10.8 38.6 10 39.4 10 40.5Z"/>`,
  `<path stroke-width="1.2" d="M13 43.5L13 41.8M16.5 43.5L16.5 41.8M20 43.5L20 41.8M23.5 43.5L23.5 41.8M27 43.5L27 41.8M30.5 43.5L30.5 41.8M34 43.5L34 41.8"/>`,
].join('');

/** A body that flares to the base, from `top` (y) and `half` (half width at the top). */
function body(top: number, half: number): string {
  return `<path ${FILL} d="M${24 - half} ${top}L${24 + half} ${top}L${31.5} 38.6L${16.5} 38.6Z"/>`;
}

const PIECES: Record<string, string> = {
  pawn: [
    body(25, 3.6),
    `<path ${FILL} d="M18.8 25.5L29.2 25.5L28.6 22.8L19.4 22.8Z"/>`,
    `<circle ${FILL} cx="24" cy="15.8" r="5.6"/>`,
    `<path stroke-width="1.3" d="M21.6 15.8L26.4 15.8"/>`,
    rivets([[21.5, 33], [26.5, 33]]),
    gear(24, 31, 2.2, 6),
    BASE,
  ].join(''),
  rook: [
    `<path ${FILL} d="M14.5 38.6L16 21.5L32 21.5L33.5 38.6Z"/>`,
    `<path ${FILL} d="M13 21.8L35 21.8L35 12L30.6 12L30.6 15.6L26.2 15.6L26.2 12L21.8 12L21.8 15.6L17.4 15.6L17.4 12L13 12Z"/>`,
    rivets([[15, 20], [19.5, 20], [24, 20], [28.5, 20], [33, 20]]),
    clock(24, 30, 4.6),
    BASE,
  ].join(''),
  bishop: [
    body(27.6, 3.2),
    `<path ${FILL} d="M18.4 28L29.6 28L29 25.4L19 25.4Z"/>`,
    `<path ${FILL} d="M24 7C29.4 11 31.4 15.5 30.4 20.2C29.6 23.6 27 25.4 24 25.4C21 25.4 18.4 23.6 17.6 20.2C16.6 15.5 18.6 11 24 7Z"/>`,
    `<path stroke-width="1.8" d="M21.6 13.4L27 18.8"/>`,
    `<circle ${ACCENT} stroke-width="1.3" cx="24" cy="5" r="1.9"/>`,
    gear(24, 33, 2.6, 7),
    BASE,
  ].join(''),
  knight: [
    `<path ${FILL} d="M15 38.6C14.8 33.2 17.2 29.6 21 27.4C19.5 26.4 16.8 26.8 14.2 28.6C12.3 29.8 10.4 28.8 10.8 26.5C11.5 22.6 14.6 18.6 17.8 15.5L17.2 10.8L20.6 12.9C22 11.8 23.6 11 25.2 10.9C31.4 10.4 35.4 15.8 35.6 23.8C35.8 29.4 34.8 34.4 33.6 38.6Z"/>`,
    gear(20.6, 18.4, 1.7, 6),
    `<path stroke-width="1.2" d="M12.3 26.1L13.6 26M26.5 12.4C30.6 15 32.6 20.4 32.2 27.2"/>`,
    rivets([[28.8, 17], [30.3, 21], [30.8, 25.2], [30.6, 29.4]]),
    // The winding key in the knight's back.
    `<path ${ACCENT} stroke-width="1.2" d="M35.4 22.6L39.6 22.6M39.6 20.2C41.6 20.2 42.6 21.4 42.6 22.6C42.6 23.8 41.6 25 39.6 25Z"/>`,
    BASE,
  ].join(''),
  queen: [
    body(26.4, 3.6),
    `<path ${FILL} d="M17.2 26.8C21.3 25.3 26.7 25.3 30.8 26.8L33.5 13.2L28.9 19.6L27.3 10.5L24 18.6L20.7 10.5L19.1 19.6L14.5 13.2Z"/>`,
    `<circle ${ACCENT} stroke-width="1.4" cx="14.3" cy="11.6" r="1.9"/>`,
    `<circle ${ACCENT} stroke-width="1.4" cx="20.6" cy="8.8" r="1.9"/>`,
    `<circle ${ACCENT} stroke-width="1.4" cx="27.4" cy="8.8" r="1.9"/>`,
    `<circle ${ACCENT} stroke-width="1.4" cx="33.7" cy="11.6" r="1.9"/>`,
    gear(24, 32.6, 2.8, 8),
    BASE,
  ].join(''),
  king: [
    body(26.6, 3.6),
    `<path ${FILL} d="M17 26.9C21.2 25.4 26.8 25.4 31 26.9L32.6 17.3C27 15.6 21 15.6 15.4 17.4Z"/>`,
    `<path ${ACCENT} stroke-width="1.6" d="M22.4 2.6L25.6 2.6L25.6 6.4L29.3 6.4L29.3 9.5L25.6 9.5L25.6 16L22.4 16L22.4 9.5L18.7 9.5L18.7 6.4L22.4 6.4Z"/>`,
    rivets([[19, 21.6], [24, 21], [29, 21.6]]),
    clock(24, 32.4, 4),
    BASE,
  ].join(''),
};

export const CLOCKWORK_ART: Record<string, string> = Object.fromEntries(Object.entries(PIECES).map(([type, art]) => [type, `${OPEN}${art}</svg>`]));
