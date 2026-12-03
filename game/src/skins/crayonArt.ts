/**
 * The Crayon Set (Tower 1 reward): Wren drew every piece in crayon. Each piece
 * keeps the classic silhouette (docs/progression.md 3.1): the King's cross,
 * the Queen's crown points, the Rook's battlements, the Bishop's mitre, the
 * Knight's head and the Pawn's round top. The outline is drawn twice, a little
 * off, like a crayon going round again, with scribbled shading inside.
 * Same 48x48 grid and colour variables as the classic set.
 */

const OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
const FILL = 'style="fill:var(--pc-fill)"';
const INK = 'style="fill:currentColor"';

/** A shape: filled with a bold outline, then the same outline again, slightly off and faint. */
function crayon(d: string): string {
  return `<path ${FILL} stroke-width="2.4" d="${d}"/><path stroke-width="1.1" stroke-opacity="0.55" transform="translate(0.7 -0.6)" d="${d}"/>`;
}

/** Scribbled shading inside a shape. */
function scribble(d: string): string {
  return `<path style="stroke:var(--pc-hatch)" stroke-width="1.1" d="${d}"/>`;
}

const BASE = crayon('M9.5 43.6C15.5 42.4 32.5 44.3 38.8 43.1L37.9 39.4C30.5 38.3 17.5 40.2 10.6 39.1Z');

const PIECES: Record<string, string> = {
  pawn: [
    crayon('M15.8 39.3C16.6 34.5 18.6 29.2 21.4 25.7L26.8 25.6C29.6 29.4 31.4 34.6 32.2 39.4Z'),
    crayon('M18.7 26.1C21.5 24.6 26.8 24.7 29.4 26L28.6 23.3C25.8 22.6 22.1 22.7 19.4 23.4Z'),
    crayon('M24.1 9.4C27.6 9.2 30.2 11.9 30 15.3C29.8 18.7 27 21.5 23.8 21.3C20.5 21.1 18 18.4 18.2 15C18.4 11.8 20.9 9.6 24.1 9.4Z'),
    scribble('M19 37.5L22.5 30M21.5 38L25.5 29M24.5 38.3L28 31.5M27.5 38.2L29.6 34'),
    BASE,
  ].join(''),
  rook: [
    crayon('M13.6 39.4L15.7 21.8L32.4 21.6L34.6 39.3Z'),
    crayon('M12.4 21.9L35.6 21.5L35.2 11.6L30.8 11.8L30.9 15.4L26.5 15.3L26.4 11.5L21.7 11.6L21.8 15.4L17.3 15.5L17.1 11.7L12.6 11.9Z'),
    `<path stroke-width="1.4" d="M16 26.5C21 25.9 27 26.2 32 26.4"/>`,
    scribble('M16.5 37.5L19.5 29M19.5 38L22.5 29.5M22.5 38.2L25.5 29.4M25.5 38.3L28.5 29.6M28.5 38.4L31 31.5'),
    BASE,
  ].join(''),
  bishop: [
    crayon('M15.6 39.3C17.4 34.4 19.3 30.6 21.2 28L27 27.9C29 30.7 30.7 34.4 32.4 39.4Z'),
    crayon('M18.3 28.4C21.6 26.9 26.6 27 29.8 28.3L29.2 25.6C26 24.8 22 24.9 18.8 25.7Z'),
    crayon('M24 6.9C29.5 11 31.6 15.6 30.6 20.2C29.8 23.6 27.1 25.4 24 25.4C20.8 25.4 18.1 23.6 17.4 20.2C16.5 15.6 18.6 11 24 6.9Z'),
    `<path stroke-width="1.8" d="M21.6 13.4L27.1 18.9"/>`,
    `<circle ${INK} stroke="none" cx="24" cy="5" r="1.9"/>`,
    scribble('M18.5 37.6L21.5 31M21.5 38L24.5 30.5M24.5 38.3L27.5 31.5M27.5 38.3L29.8 34'),
    BASE,
  ].join(''),
  knight: [
    crayon('M14.8 39.3C14.7 33.6 17.1 29.8 21 27.4C19.4 26.4 16.6 26.8 14 28.6C12.1 29.9 10.2 28.8 10.6 26.5C11.3 22.6 14.4 18.6 17.6 15.5L17 10.9L20.4 13C21.8 11.8 23.4 11.1 25 10.9C31.3 10.4 35.4 15.8 35.6 23.8C35.8 29.6 34.6 34.8 33.4 39.4Z'),
    `<circle ${INK} stroke="none" cx="20.4" cy="18.4" r="1.4"/>`,
    `<path stroke-width="1.4" d="M12.2 26.2L13.6 26.1"/>`,
    `<path stroke-width="1.5" d="M26.5 12.4C30.8 15 32.8 20.5 32.4 27.5M29 14.5C31.7 18 32.6 23.5 31.7 31"/>`,
    scribble('M18.2 37.8L22.5 30M21.5 38.1L26 30.5M25 38.3L29.5 29M28.4 38.4L32.2 31'),
    BASE,
  ].join(''),
  queen: [
    crayon('M14.4 39.3C16.6 33.8 18.5 29.6 20.6 26.4L27.6 26.3C29.6 29.7 31.5 33.9 33.6 39.4Z'),
    crayon('M17.3 26.8C21.3 25.2 27 25.3 30.9 26.7L33.6 13.2L29 19.7L27.3 10.5L24 18.7L20.8 10.6L19.1 19.8L14.5 13.3Z'),
    `<circle ${FILL} stroke-width="1.8" cx="14.3" cy="11.6" r="2"/>`,
    `<circle ${FILL} stroke-width="1.8" cx="20.6" cy="8.8" r="2"/>`,
    `<circle ${FILL} stroke-width="1.8" cx="27.5" cy="8.7" r="2"/>`,
    `<circle ${FILL} stroke-width="1.8" cx="33.8" cy="11.5" r="2"/>`,
    scribble('M17.5 37.6L21 30.5M20.5 38L24.5 29.5M24 38.3L28 29.8M27.5 38.3L31 31.5'),
    BASE,
  ].join(''),
  king: [
    crayon('M14.4 39.3C16.5 34 18.4 29.9 20.6 26.6L27.5 26.5C29.6 29.9 31.5 34 33.6 39.4Z'),
    crayon('M17 26.9C21.2 25.4 26.9 25.4 31 26.8L32.6 17.3C27 15.6 21 15.6 15.4 17.4Z'),
    crayon('M22.4 2.6L25.6 2.5L25.7 6.4L29.3 6.3L29.4 9.4L25.8 9.5L25.9 15.9L22.3 16L22.2 9.6L18.6 9.7L18.5 6.6L22.3 6.5Z'),
    `<path stroke-width="1.4" d="M17.2 21.6C21.5 20.8 26.6 20.8 30.8 21.5"/>`,
    scribble('M17.5 37.6L21 30.5M20.5 38L24.5 29.5M24 38.3L28 29.8M27.5 38.3L31 31.5'),
    BASE,
  ].join(''),
};

export const CRAYON_ART: Record<string, string> = Object.fromEntries(Object.entries(PIECES).map(([type, body]) => [type, `${OPEN}${body}</svg>`]));
