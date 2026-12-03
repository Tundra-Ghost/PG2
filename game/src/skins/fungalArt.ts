/**
 * The Fungal Set (Tower 3 reward): grown, not carved, in the Old Palm House.
 * Each piece keeps the classic silhouette (docs/progression.md 3.1): the
 * King's cross, the Queen's crown points, the Rook's battlements, the
 * Bishop's mitre, the Knight's head and the Pawn's round top. Mushroom
 * details (spots, gills, shelf fungus, caps on the crown points) use the
 * accent colour, which stands clear of the outline on both sides. Same 48x48
 * grid and colour variables as the classic set.
 */

const OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
const FILL = 'style="fill:var(--pc-fill)"';
const ACCENT = 'style="fill:var(--pc-accent,var(--pc-fill))"';
const INK = 'style="fill:currentColor"';

/** Spots on a cap. */
function spots(points: [number, number, number][]): string {
  return points.map(([x, y, r]) => `<circle ${INK} stroke="none" cx="${x}" cy="${y}" r="${r}"/>`).join('');
}

/** A small shelf fungus (bracket) growing out to one side at (x, y). */
function shelf(x: number, y: number, dir: 1 | -1, w = 4.4): string {
  const tip = x + dir * w;
  return `<path ${ACCENT} stroke-width="1.3" d="M${x} ${y - 1.4}C${x + dir * w * 0.6} ${y - 2.4} ${tip} ${y - 1} ${tip} ${y + 0.4}L${x} ${y + 1.2}Z"/>`;
}

/** The base: a mossy mound with root threads (mycelium) along its foot. */
const BASE = [
  `<path ${FILL} d="M10 43.5L38 43.5C38 40.6 36 38.6 33 38.6L15 38.6C12 38.6 10 40.6 10 43.5Z"/>`,
  `<path stroke-width="1.1" d="M14 43.5C15 42 16.5 41.6 18 42.2M22 43.5C23 41.8 25 41.6 26.4 42.6M30 43.5C31 42 33 41.8 34.4 42.4"/>`,
].join('');

/** A stem that flares into the mound, from `top` (y) and `half` (half width at the top). */
function stem(top: number, half: number): string {
  return `<path ${FILL} d="M${24 - half} ${top}C${24 - half} ${top + 6} ${24 - half - 1.6} 34 ${16.5} 38.6L${31.5} 38.6C${24 + half + 1.6} 34 ${24 + half} ${top + 6} ${24 + half} ${top}Z"/>`;
}

const PIECES: Record<string, string> = {
  pawn: [
    stem(23.4, 3.4),
    // A round puffball top: the pawn's round head.
    `<circle ${FILL} cx="24" cy="16.4" r="6.6"/>`,
    spots([[21.8, 14.4, 0.9], [25.8, 13.6, 0.75], [24.6, 18.2, 0.7]]),
    shelf(27.2, 31, 1, 3.4),
    BASE,
  ].join(''),
  rook: [
    `<path ${FILL} d="M15 38.6C15.6 32 15.8 26 16 21.5L32 21.5C32.2 26 32.4 32 33 38.6Z"/>`,
    // Battlements: a cut stump with notches.
    `<path ${FILL} d="M13 21.8L35 21.8L35 12L30.6 12L30.6 15.6L26.2 15.6L26.2 12L21.8 12L21.8 15.6L17.4 15.6L17.4 12L13 12Z"/>`,
    `<path stroke-width="1.1" d="M20 19C21.5 18.2 26.5 18.2 28 19"/>`,
    shelf(16.2, 27, -1, 4.6),
    shelf(31.8, 31.5, 1, 4.6),
    shelf(16, 34.2, -1, 3.4),
    `<path stroke-width="1.1" d="M24 23.5L24 36.5"/>`,
    BASE,
  ].join(''),
  bishop: [
    stem(28, 3.2),
    `<path ${FILL} d="M18.4 28.4L29.6 28.4L29 25.6L19 25.6Z"/>`,
    // A morel cap: the mitre shape, honeycombed.
    `<path ${FILL} d="M24 6.4C29.4 10.6 31.4 15.4 30.4 20.2C29.6 23.8 27 25.6 24 25.6C21 25.6 18.4 23.8 17.6 20.2C16.6 15.4 18.6 10.6 24 6.4Z"/>`,
    `<path stroke-width="1.8" d="M21.6 13.4L27 18.8"/>`,
    `<path stroke-width="1" d="M19.2 18.6L21 20.4M26.8 22L28.4 20.2M22.6 22.8L24.4 21"/>`,
    `<circle ${ACCENT} stroke-width="1.3" cx="24" cy="4.4" r="1.9"/>`,
    shelf(26.4, 33.4, 1, 3.6),
    BASE,
  ].join(''),
  knight: [
    `<path ${FILL} d="M15 38.6C14.8 33.2 17.2 29.6 21 27.4C19.5 26.4 16.8 26.8 14.2 28.6C12.3 29.8 10.4 28.8 10.8 26.5C11.5 22.6 14.6 18.6 17.8 15.5L17.2 10.8L20.6 12.9C22 11.8 23.6 11 25.2 10.9C31.4 10.4 35.4 15.8 35.6 23.8C35.8 29.4 34.8 34.4 33.6 38.6Z"/>`,
    `<circle ${INK} stroke="none" cx="20.4" cy="17.6" r="1.3"/>`,
    `<path stroke-width="1.2" d="M12.3 26.1L13.6 26"/>`,
    // A mane of little mushrooms down the neck.
    `<path ${ACCENT} stroke-width="1.2" d="M27.6 12.4C29.8 11.2 32 12.2 32.2 14.2C30.6 14.6 28.8 14.2 27.6 12.4Z"/>`,
    `<path ${ACCENT} stroke-width="1.2" d="M31 17C33.4 16.2 35.4 17.6 35.4 19.6C33.6 19.8 32 19 31 17Z"/>`,
    `<path ${ACCENT} stroke-width="1.2" d="M32.4 22.6C34.8 22 36.6 23.6 36.4 25.6C34.6 25.6 33.2 24.6 32.4 22.6Z"/>`,
    BASE,
  ].join(''),
  queen: [
    stem(26.4, 3.6),
    `<path ${FILL} d="M17.2 26.8C21.3 25.3 26.7 25.3 30.8 26.8L33.5 13.2L28.9 19.6L27.3 10.5L24 18.6L20.7 10.5L19.1 19.6L14.5 13.2Z"/>`,
    // Each crown point wears a tiny mushroom cap.
    `<path ${ACCENT} stroke-width="1.3" d="M12 13.8C12 11 17 11 17 13.8Z"/>`,
    `<path ${ACCENT} stroke-width="1.3" d="M18.2 11C18.2 8.2 23.2 8.2 23.2 11Z"/>`,
    `<path ${ACCENT} stroke-width="1.3" d="M24.8 11C24.8 8.2 29.8 8.2 29.8 11Z"/>`,
    `<path ${ACCENT} stroke-width="1.3" d="M31 13.8C31 11 36 11 36 13.8Z"/>`,
    `<path stroke-width="1" d="M21 23.4C23 22.8 25 22.8 27 23.4"/>`,
    shelf(27.4, 32.6, 1, 3.8),
    BASE,
  ].join(''),
  king: [
    stem(26.6, 3.6),
    // A wide cap with gills under it.
    `<path ${FILL} d="M15 25.4C15 19.6 19 16.2 24 16.2C29 16.2 33 19.6 33 25.4Z"/>`,
    `<path stroke-width="1" d="M18.4 25.4L19.8 23.4M21.6 25.4L22.4 23.2M24 25.4L24 23.2M26.4 25.4L25.6 23.2M29.6 25.4L28.2 23.4"/>`,
    spots([[19.6, 20.4, 1], [23.2, 18.8, 0.85], [28.2, 20, 1]]),
    `<path ${ACCENT} stroke-width="1.6" d="M22.4 2.6L25.6 2.6L25.6 6.4L29.3 6.4L29.3 9.5L25.6 9.5L25.6 16L22.4 16L22.4 9.5L18.7 9.5L18.7 6.4L22.4 6.4Z"/>`,
    shelf(27.4, 32.8, 1, 3.8),
    shelf(20.6, 35, -1, 3.2),
    BASE,
  ].join(''),
};

export const FUNGAL_ART: Record<string, string> = Object.fromEntries(Object.entries(PIECES).map(([type, art]) => [type, `${OPEN}${art}</svg>`]));
