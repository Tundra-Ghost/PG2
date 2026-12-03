/**
 * The Full Pigeon Set (#245): every chess piece is a pigeon from
 * docs/characters.md wearing its signature item. The item carries the
 * piece type, so it is drawn big and sits on top, where a chess player
 * looks first. Same 48x48 grid and colour variables as the classic set.
 */

const OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
const FILL = 'style="fill:var(--pc-fill)"';
const ACCENT = 'style="fill:var(--pc-accent,var(--pc-fill))"';
const INK = 'style="fill:currentColor"';
const HATCH = '<g style="stroke:var(--pc-hatch)" stroke-width="0.9">';

const PLINTH = `<path ${FILL} d="M9 44L39 44L39 41.5C39 39.5 37.5 38.5 35.5 38.5L12.5 38.5C10.5 38.5 9 39.5 9 41.5Z"/>`;

/** Body, tail and wing, facing right. */
const BODY = [
  `<path ${FILL} d="M8 29.5L15.5 28C17.5 25 21.5 23.5 26 24.5C31 25.5 34.5 29 34.5 33C34.5 36.5 31.5 38.5 26.5 38.5L18.5 38.5C15.5 38.5 14 36.5 14.5 33.5Z"/>`,
  `${HATCH}<path d="M18 31.5C22 30 26.5 31 29.5 34.5M19 35C22 34 25 34.5 27.5 36.5"/>`,
  `<g style="opacity:var(--pc-xhatch,0)"><path d="M28 27L31.5 30.5M25.5 26L30 30.5"/></g></g>`,
].join('');

/** Head with beak and eye, under the hat. */
const HEAD = [
  `<circle ${FILL} cx="29" cy="21" r="5.5"/>`,
  `<path ${INK} stroke-width="1.2" d="M34 19.8L38 21.6L34 23.2Z"/>`,
  `<circle ${INK} stroke="none" cx="30.6" cy="20" r="1.3"/>`,
].join('');

const HATS: Record<string, string> = {
  // A gold crown with a cross on top: the tallest piece.
  king: [
    `<path ${ACCENT} d="M23.5 17L34.5 17L35 11L32 13.5L29 9.5L26 13.5L23 11Z"/>`,
    `<path ${ACCENT} stroke-width="1.6" d="M27.5 1.5L30.5 1.5L30.5 3.5L32.5 3.5L32.5 6L30.5 6L30.5 9L27.5 9L27.5 6L25.5 6L25.5 3.5L27.5 3.5Z"/>`,
  ].join(''),
  // A tall crown of points, each with a pearl.
  queen: [
    `<path ${ACCENT} d="M23.5 17L34.5 17L36 6.5L32.5 11L29 4.5L25.5 11L22 6.5Z"/>`,
    `<circle ${ACCENT} stroke-width="1.4" cx="22" cy="5.5" r="1.6"/>`,
    `<circle ${ACCENT} stroke-width="1.4" cx="29" cy="3.5" r="1.6"/>`,
    `<circle ${ACCENT} stroke-width="1.4" cx="36" cy="5.5" r="1.6"/>`,
  ].join(''),
  // A mitre with the bishop's slit, leaning a little.
  bishop: [
    `<path ${ACCENT} d="M24 17.5L34 17.5C34.5 12.5 33 9 29.5 6C26 8.5 23.5 12.5 24 17.5Z"/>`,
    `<path stroke-width="1.6" d="M27.5 10L31.5 14"/>`,
    `<circle ${ACCENT} stroke-width="1.4" cx="29.5" cy="4.5" r="1.5"/>`,
  ].join(''),
  // A stone tower worn as a hat, with battlements.
  rook: [
    `<path ${ACCENT} d="M24 17.5L34 17.5L33 11L35 11L35 6L32.5 6L32.5 8L30.5 8L30.5 6L27.5 6L27.5 8L25.5 8L25.5 6L23 6L23 11L25 11Z"/>`,
    `<path stroke-width="1.2" d="M25 11L33 11"/>`,
  ].join(''),
  // A small paper soldier hat.
  pawn: `<path ${ACCENT} d="M23.5 16.5L34.5 16.5L29 9Z"/>`,
};

/** The knight wears a horse-head helmet instead of showing its own head. */
const KNIGHT_HELMET = [
  `<path ${ACCENT} d="M22.5 25C21.5 18 23.5 10.5 29 7.5L29.5 3L32.5 6.5C37 8 40 12 41 17L41 20C39.5 21.5 37 21.5 35.5 20L33 18.5C32 21 30 24 28 26Z"/>`,
  `<circle ${INK} stroke="none" cx="33" cy="12" r="1.4"/>`,
  `<path stroke-width="1.2" d="M26 12C25 15.5 25 19 26 22.5"/>`,
].join('');

/** The bird is drawn smaller than its hat would suggest, so the hat (the piece type) reads first. */
const BIRD = (parts: string) => `<g transform="translate(24 38.5) scale(0.8) translate(-24 -38.5)">${parts}</g>`;
/** Hats are drawn 1.3 times size, standing on the smaller head. */
const HAT = (parts: string) => `<g transform="translate(28 20.6) scale(1.3) translate(-29 -17)">${parts}</g>`;

function pigeon(type: string, scale = 1): string {
  const parts = type === 'knight'
    ? BIRD(BODY) + `<g transform="translate(-1 1.5)">${KNIGHT_HELMET}</g>`
    : BIRD(BODY + HEAD) + HAT(HATS[type]);
  // Pawns are drawn a size smaller, standing on the same plinth.
  const figure = scale === 1 ? parts : `<g transform="translate(24 38.5) scale(${scale}) translate(-24 -38.5)">${parts}</g>`;
  return `${OPEN}${figure}${PLINTH}</svg>`;
}

export const PIGEON_ART: Record<string, string> = {
  king: pigeon('king'),
  queen: pigeon('queen'),
  bishop: pigeon('bishop'),
  knight: pigeon('knight'),
  rook: pigeon('rook'),
  pawn: pigeon('pawn', 0.84),
};

/** Gerald's flat, unimpressed eye: a half-closed lid over the pupil. */
const GERALD_HEAD = [
  `<circle ${FILL} cx="29" cy="21" r="5.5"/>`,
  `<path ${INK} stroke-width="1.2" d="M34 19.8L38 21.6L34 23.2Z"/>`,
  `<path ${INK} stroke="none" d="M29.3 20.3A1.4 1.4 0 0 0 32.1 20.3Z"/>`,
  `<path stroke-width="1.3" d="M28.8 20.2L32.6 19.8"/>`,
  // A neck line in the accent colour, a nod to the sheen on his sprite.
  `<path style="stroke:var(--pc-accent,currentColor)" stroke-width="1.4" d="M25.5 25C27 26.3 29.5 26.6 31.5 25.6"/>`,
].join('');

/**
 * Gerald's Crown (tower-5.md section 11, Rare): the Flock's King is Gerald, crown
 * slightly askew. The crown keeps the king's cross, so the piece still reads as
 * a king first; it is only tilted. Same grid, plinth and colour variables as the
 * Full Pigeon Set king.
 */
export const GERALDS_CROWN_KING = `${OPEN}${BIRD(BODY + GERALD_HEAD)}<g transform="rotate(-14 29 17)">${HAT(HATS.king)}</g>${PLINTH}</svg>`;
