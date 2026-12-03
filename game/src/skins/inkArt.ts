/**
 * The Ink Murmuration (Tower 5 reward): the Black Flock from docs/characters.md,
 * drawn in brush ink. Each pigeon stands on a pool of ink with three tiny birds
 * lifting off it, the murmuration. Each wears what makes it its piece, big and
 * on top, so the classic landmarks stay (docs/progression.md 3.1): Emperor
 * Coo-lius's laurel and cross, Queen Coo-leopatra's tall crown with its cobra,
 * Friar Tuck-in's mitre over his hood (and his bread roll), Sir Pidgeval's
 * horse-head helm and plume, Count Rookula's tower hat and high collar,
 * Corporal Crumb's spiked helmet. Same 48x48 grid and colour variables as the
 * classic set.
 */

const OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
const FILL = 'style="fill:var(--pc-fill)"';
const ACCENT = 'style="fill:var(--pc-accent,var(--pc-fill))"';
const INK = 'style="fill:currentColor"';
const HATCH = '<g style="stroke:var(--pc-hatch)" stroke-width="0.9">';

/** The plinth: a pool of ink, and three tiny birds lifting off it. */
const POOL = [
  `<path ${FILL} d="M9 44.2C9 40.6 15 39.2 24 39.2S39 40.6 39 44.2Z"/>`,
  `${HATCH}<path d="M13.4 42.4C17 41.4 21 41.2 24.6 41.4M27 41.6C29.6 41.8 32 42.2 34.2 42.8"/></g>`,
  `<path stroke-width="1.3" d="M5.6 37.4L7 38.6L8.4 37.4M38.8 35.2L40.4 36.6L42 35.2M41.4 39.6L42.6 40.6L43.8 39.6"/>`,
].join('');

/** An upright pigeon, beak to the right, tail behind. */
const BODY = [
  `<path ${FILL} stroke-width="1.6" d="M17.5 33.5L11 37.5L17 38.5Z"/>`,
  `<path ${FILL} d="M17 38.6C15.2 32.5 16.2 25.6 21 22.8C25 20.6 29.8 21.6 31.8 25.2C33.8 29 33.4 34.2 31 38.6Z"/>`,
  `${HATCH}<path d="M19.4 29.5C21 31 21.6 33.8 21.2 36.5M22.4 28C24 30 24.6 33 24.2 36.5"/><g style="opacity:var(--pc-xhatch,0)"><path d="M27 27.5L30.4 31M26 30.5L29.6 34"/></g></g>`,
].join('');

const HEAD = [
  `<circle ${FILL} cx="25" cy="16.6" r="5.2"/>`,
  `<path ${INK} stroke-width="1.1" d="M29.8 15.3L33.8 16.7L29.8 18.1Z"/>`,
  `<circle ${INK} stroke="none" cx="26.9" cy="15.6" r="1.2"/>`,
].join('');

/** Narrowed, suspicious eyes: a lid line over the eye. */
const SQUINT = `<path stroke-width="1.2" d="M25.2 14.2L28.6 14.8"/>`;

const KING = [
  BODY,
  // The toga over one shoulder.
  `<path ${ACCENT} d="M20.4 23.6C23.4 25.6 27 30 28.4 38.6L32 38.6C33.6 32.4 32.4 26.6 29.4 23.4C26.4 22.4 23 22.6 20.4 23.6Z"/>`,
  `${HATCH}<path d="M24 26C26.2 28.4 27.6 32 28.4 35.6"/></g>`,
  HEAD,
  SQUINT,
  // The laurel wreath round the crown.
  `<path stroke-width="1.4" d="M18.8 13.4C18.4 11 19.2 9 20.6 7.8M31.2 13.4C31.6 11 30.8 9 29.4 7.8"/>`,
  `<path ${ACCENT} stroke-width="1.1" d="M18.6 11.6l-2-1.2 2.2-.4zM19.4 9l-1.8-1.6 2.2 0zM31.4 11.6l2-1.2-2.2-.4zM30.6 9l1.8-1.6-2.2 0z"/>`,
  // A small crown and the cross.
  `<path ${ACCENT} d="M20.6 12.6L29.4 12.6L29.8 7.6L27.4 9.4L25 6.4L22.6 9.4L20.2 7.6Z"/>`,
  `<path ${ACCENT} stroke-width="1.5" d="M23.6 0.8L26.4 0.8L26.4 2.4L28 2.4L28 4.6L26.4 4.6L26.4 6.2L23.6 6.2L23.6 4.6L22 4.6L22 2.4L23.6 2.4Z"/>`,
].join('');

const QUEEN = [
  BODY,
  HEAD,
  // Heavy eyeliner, swept back.
  `<path stroke-width="1.3" d="M25 15.2L23 14.2"/>`,
  // A broad collar necklace.
  `<path ${ACCENT} stroke-width="1.4" d="M19.2 22.4C22.6 25.2 27.4 25.2 30.8 22.4L31.6 24.6C27.6 28 22.4 28 18.4 24.6Z"/>`,
  `<path stroke-width="1" d="M21.4 24.8L21.8 26M25 25.6L25 26.8M28.6 24.8L28.2 26"/>`,
  // A tall crown of points, a cobra rising at its front.
  `<path ${ACCENT} d="M19.4 12.6L30.6 12.6L32.2 3.8L28.4 8.2L25 1.8L21.6 8.2L17.8 3.8Z"/>`,
  `<path ${ACCENT} stroke-width="1.3" d="M31.2 12.4C33.4 10.6 33.8 7.6 32.6 5.6C34.6 5 36 6.4 35.6 8.2C35.2 9.4 34 9.6 33.6 8.8"/>`,
  `<circle ${ACCENT} stroke-width="1.3" cx="25" cy="2.2" r="1.5"/>`,
].join('');

const BISHOP = [
  // The brown hood, round the head.
  `<path ${ACCENT} d="M18.2 24C16.8 19.2 17.6 13.8 21.4 11.6L29.4 11.6C32.4 13.6 33 18.6 31.8 22.8C28 25.4 22 25.6 18.2 24Z"/>`,
  BODY,
  HEAD,
  // The rope belt.
  `<path stroke-width="1.4" d="M17.2 31.4C21.6 32.6 27.4 32.6 32.4 31.2M24.2 32.2L23.4 36.2"/>`,
  // The mitre, on top of the hood, with its slit.
  `<path ${ACCENT} d="M20.2 12.4C19.8 8 21.8 4.6 25 2.2C28.2 4.6 30.2 8 29.8 12.4Z"/>`,
  `<path stroke-width="1.5" d="M23.2 6.2L26.8 10"/>`,
  `<circle ${ACCENT} stroke-width="1.3" cx="25" cy="2.2" r="1.3"/>`,
  // A half-eaten bread roll under the wing, and crumbs.
  `<path ${ACCENT} stroke-width="1.4" d="M10.6 30.6C10.6 27.8 15.4 27 17.8 28.6L16.6 30.4L17.8 32.2C15.4 33.6 10.6 33.2 10.6 30.6Z"/>`,
  `<path ${INK} stroke="none" d="M27.6 26.2h1v1h-1zM29.4 28.4h1v1h-1z"/>`,
].join('');

const KNIGHT = [
  // A tattered cape behind.
  `<path ${ACCENT} d="M19.4 23.4C15.6 27 13.2 32.6 13.4 38.6L15.6 36.8L17 38.6L18.6 36.6Z"/>`,
  BODY,
  // A horse-head helm instead of the bird's own head, visor down, a pale eye behind it.
  `<path ${FILL} d="M18.4 22.8C17.4 16 19.4 9.4 24.6 6.6L25.2 2.4L28 5.6C32.4 7 35.4 10.8 36.4 15.6L36.4 18.6C35 20 32.6 20 31.2 18.6L28.8 17.2C27.8 19.6 26 22.4 24 24Z"/>`,
  `<path stroke-width="1.2" d="M26.4 10.4L31 10.4"/>`,
  `<circle ${ACCENT} stroke-width="1" cx="28.6" cy="12.6" r="1"/>`,
  // The tall plume.
  `<path ${ACCENT} stroke-width="1.5" d="M24.6 6.6C21.6 3.8 17.6 3 14.8 4.2C16.4 5.6 17 7.6 16.6 9.8C19 8.2 21.8 7.8 24 8.6Z"/>`,
  // A small dark shield.
  `<path ${ACCENT} stroke-width="1.4" d="M22.6 27L28.4 27L28.4 30.4C28.4 32.4 25.5 33.8 25.5 33.8C25.5 33.8 22.6 32.4 22.6 30.4Z"/>`,
].join('');

const ROOK = [
  // The high-collared cape, red lined, round the shoulders.
  `<path ${ACCENT} d="M17.8 26C16.4 21.6 17.4 17.6 19.6 15.6L21.4 22C23.8 22.8 26.2 22.8 28.6 22L30.4 15.6C32.6 17.6 33.6 21.6 32.2 26C27.6 24.6 22.4 24.6 17.8 26Z"/>`,
  BODY,
  HEAD,
  // A widow's peak of dark feathers.
  `<path ${INK} stroke="none" d="M22.6 11.8L25 14.4L27.4 11.8Z"/>`,
  // A dark stone tower worn as a hat, with battlements.
  `<path ${ACCENT} d="M19.6 12.8L30.4 12.8L29.6 7.4L31.4 7.4L31.4 2.2L28.8 2.2L28.8 4.2L26.4 4.2L26.4 2.2L23.6 2.2L23.6 4.2L21.2 4.2L21.2 2.2L18.6 2.2L18.6 7.4L20.4 7.4Z"/>`,
  `<path stroke-width="1.1" d="M20.4 7.4L29.6 7.4M24 9.4L24 11.2M26 9.4L26 11.2"/>`,
].join('');

const PAWN = [
  BODY,
  HEAD,
  SQUINT,
  // Corporal Crumb's iron helmet with a short spike: the pawn's round top.
  `<path ${ACCENT} d="M19.4 14.4C19.4 7.6 30.6 7.6 30.6 14.4Z"/>`,
  `<path stroke-width="1.4" d="M18.4 14.6L31.6 14.6M25 9.2L25 5.6"/>`,
  // A tiny shield.
  `<path ${ACCENT} stroke-width="1.3" d="M23 27.6L28 27.6L28 30.4C28 32 25.5 33.2 25.5 33.2C25.5 33.2 23 32 23 30.4Z"/>`,
].join('');

/** Pawns stand a size smaller in the same pool. */
const SMALL = (parts: string) => `<g transform="translate(24 39.5) scale(0.84) translate(-24 -39.5)">${parts}</g>`;

export const INK_ART: Record<string, string> = {
  king: `${OPEN}${KING}${POOL}</svg>`,
  queen: `${OPEN}${QUEEN}${POOL}</svg>`,
  bishop: `${OPEN}${BISHOP}${POOL}</svg>`,
  knight: `${OPEN}${KNIGHT}${POOL}</svg>`,
  rook: `${OPEN}${ROOK}${POOL}</svg>`,
  pawn: `${OPEN}${SMALL(PAWN)}${POOL}</svg>`,
};
