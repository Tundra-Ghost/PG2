/**
 * House Parchment (Tower 4 reward): the White Court from docs/characters.md,
 * inked like engravings on an old score sheet. Each pigeon stands upright and
 * wears what makes it its piece, drawn big and on top: King Coo-ward's crown,
 * cross and ermine cape; Queen Featherine's taller crown of pearls and lace
 * collar; Bishop Pecksniff's leaning mitre and spectacles; Sir Lance-a-Coo's
 * horse-head helmet and lance; Lady Roostwell's tower hat and shield; Private
 * Pecks's round helmet. These keep the classic landmarks (docs/progression.md
 * 3.1). Same 48x48 grid and colour variables as the classic set.
 */

const OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
const FILL = 'style="fill:var(--pc-fill)"';
const ACCENT = 'style="fill:var(--pc-accent,var(--pc-fill))"';
const INK = 'style="fill:currentColor"';
const HATCH = '<g style="stroke:var(--pc-hatch)" stroke-width="0.9">';

/** The plinth: a rolled score sheet with two lines of notation. */
const SCROLL = [
  `<path ${FILL} d="M10.5 44L37.5 44L37.5 39.5L10.5 39.5Z"/>`,
  `<circle ${FILL} stroke-width="1.6" cx="10" cy="41.75" r="2.25"/>`,
  `<circle ${FILL} stroke-width="1.6" cx="38" cy="41.75" r="2.25"/>`,
  `${HATCH}<path d="M14 41L19 41M21 41L24.5 41M27 41L33 41M14 42.8L17.5 42.8M20 42.8L26 42.8M28 42.8L31 42.8"/></g>`,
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

/** King Coo-ward's ermine cape, behind the body: wider than the others. */
const CAPE = [
  `<path ${ACCENT} d="M18 23.4C13.4 28 12.6 34.4 14.2 38.6L33.8 38.6C35.4 34 34.6 28 30.6 23.4C27 25.8 21.6 25.8 18 23.4Z"/>`,
  `<path ${INK} stroke="none" d="M15.4 33.2h1v1.6h-1zM16.6 29.4h1v1.6h-1zM31.4 29.4h1v1.6h-1zM32.4 33.2h1v1.6h-1z"/>`,
].join('');

const KING = [
  CAPE,
  BODY,
  HEAD,
  // Crown and cross.
  `<path ${ACCENT} d="M19.6 12.4L30.4 12.4L31 6.6L28 9L25 5.2L22 9L19 6.6Z"/>`,
  `<path ${ACCENT} stroke-width="1.5" d="M23.6 0.8L26.4 0.8L26.4 2.6L28.2 2.6L28.2 4.8L26.4 4.8L26.4 6.4L23.6 6.4L23.6 4.8L21.8 4.8L21.8 2.6L23.6 2.6Z"/>`,
].join('');

const QUEEN = [
  BODY,
  HEAD,
  // A high lace collar: little scallops round the neck.
  `<path ${ACCENT} stroke-width="1.4" d="M19 22.2C19.6 20.4 21.4 20.4 22 22.2C22.6 20.4 24.4 20.4 25 22.2C25.6 20.4 27.4 20.4 28 22.2C28.6 20.4 30.4 20.4 31 22.2L31 23.6L19 23.6Z"/>`,
  // A taller crown of points, each with a pearl.
  `<path ${ACCENT} d="M19.4 12.6L30.6 12.6L32.2 3.8L28.4 8.2L25 1.8L21.6 8.2L17.8 3.8Z"/>`,
  `<circle ${ACCENT} stroke-width="1.3" cx="17.8" cy="3" r="1.5"/>`,
  `<circle ${ACCENT} stroke-width="1.3" cx="25" cy="1.6" r="1.5"/>`,
  `<circle ${ACCENT} stroke-width="1.3" cx="32.2" cy="3" r="1.5"/>`,
].join('');

const BISHOP = [
  BODY,
  HEAD,
  // Small round spectacles and a disapproving squint.
  `<circle stroke-width="1.1" cx="27" cy="15.6" r="1.9"/>`,
  `<path stroke-width="1.1" d="M25.1 15.4L23.6 14.8"/>`,
  // A mitre with its slit, leaning a little to one side.
  `<path ${ACCENT} d="M19.6 13C19.2 8 21.4 4.4 25.6 2C29.2 4.6 30.8 8.6 30 13Z"/>`,
  `<path stroke-width="1.5" d="M23.2 6.4L27.2 10.4"/>`,
  `<circle ${ACCENT} stroke-width="1.3" cx="25.8" cy="1.4" r="1.3"/>`,
  // The gold stole.
  `<path ${ACCENT} stroke-width="1.3" d="M23 23.4L21.6 38.4L24 38.4L25.2 23.6Z"/>`,
].join('');

const KNIGHT = [
  // The tiny lance, held under the wing.
  `<path stroke-width="1.6" d="M18.4 33L8.6 8.6"/>`,
  `<path ${ACCENT} stroke-width="1.2" d="M9.6 11.2L14.6 10.2L11.2 14.4Z"/>`,
  BODY,
  // A horse-head helmet instead of the bird's own head, visor up.
  `<path ${ACCENT} d="M18.4 22.8C17.4 16 19.4 9.4 24.6 6.6L25.2 2.4L28 5.6C32.4 7 35.4 10.8 36.4 15.6L36.4 18.6C35 20 32.6 20 31.2 18.6L28.8 17.2C27.8 19.6 26 22.4 24 24Z"/>`,
  `<circle ${INK} stroke="none" cx="28.6" cy="10.8" r="1.3"/>`,
  `<path stroke-width="1.1" d="M21.8 11C20.8 14.4 20.8 17.8 21.8 21.2"/>`,
  // The tabard's cross.
  `<path stroke-width="1.3" d="M25.6 28L25.6 34M22.8 30.8L28.4 30.8"/>`,
].join('');

const ROOK = [
  BODY,
  HEAD,
  // A stone tower worn as a hat, with battlements.
  `<path ${ACCENT} d="M19.6 12.8L30.4 12.8L29.6 7.4L31.4 7.4L31.4 2.2L28.8 2.2L28.8 4.2L26.4 4.2L26.4 2.2L23.6 2.2L23.6 4.2L21.2 4.2L21.2 2.2L18.6 2.2L18.6 7.4L20.4 7.4Z"/>`,
  `<path stroke-width="1.1" d="M20.4 7.4L29.6 7.4"/>`,
  // A small heraldic shield on her chest.
  `<path ${ACCENT} stroke-width="1.4" d="M22 26.6L29 26.6L29 30.6C29 33 25.5 34.8 25.5 34.8C25.5 34.8 22 33 22 30.6Z"/>`,
  `<path stroke-width="1.1" d="M25.5 27.6L25.5 33.4"/>`,
].join('');

const PAWN = [
  BODY,
  HEAD,
  // Private Pecks's round helmet: the pawn's round top.
  `<path ${ACCENT} d="M19.4 14.4C19.4 7.6 30.6 7.6 30.6 14.4Z"/>`,
  `<path stroke-width="1.4" d="M18.4 14.6L31.6 14.6"/>`,
].join('');

/** Pawns stand a size smaller on the same scroll. */
const SMALL = (parts: string) => `<g transform="translate(24 39.5) scale(0.84) translate(-24 -39.5)">${parts}</g>`;

export const PARCHMENT_ART: Record<string, string> = {
  king: `${OPEN}${KING}${SCROLL}</svg>`,
  queen: `${OPEN}${QUEEN}${SCROLL}</svg>`,
  bishop: `${OPEN}${BISHOP}${SCROLL}</svg>`,
  knight: `${OPEN}${KNIGHT}${SCROLL}</svg>`,
  rook: `${OPEN}${ROOK}${SCROLL}</svg>`,
  pawn: `${OPEN}${SMALL(PAWN)}${SCROLL}</svg>`,
};
