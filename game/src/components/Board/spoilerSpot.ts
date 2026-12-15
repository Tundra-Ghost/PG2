/**
 * Where Spoiler Alert's "tap the piece you will move next" bar goes (3D audit): never over a square,
 * and on screen. Under the board when there is room, else beside it on the wider side, else (a tiny
 * screen with no room anywhere) inside the board's top edge as before.
 */
export type SpoilerPlace = 'below' | 'left' | 'right' | 'over';

export interface SpoilerSpot {
  place: SpoilerPlace;
  /** Width beside the board, in px; under or over the board it sizes to its text. */
  width?: number;
}

/** The narrowest side column the bar's two lines and Cancel fit in. */
export const SIDE_MIN = 170;
const SIDE_MAX = 220;
/** Space kept between the bar and the screen edge. */
const EDGE = 8;

/**
 * `room`: free px from the board's frame to the screen's edge below, left and right.
 * `height`: the bar's height when it sits under the board.
 */
export function spoilerSpot(room: { below: number; left: number; right: number }, height: number): SpoilerSpot {
  if (room.below >= height + 6 + EDGE) return { place: 'below' };
  const side = room.left >= room.right ? 'left' : 'right';
  const space = Math.max(room.left, room.right) - 10 - EDGE;
  if (space >= SIDE_MIN) return { place: side, width: Math.min(SIDE_MAX, Math.floor(space)) };
  return { place: 'over' };
}

/**
 * Px to move a bar centred on the board so it stays inside the part of the screen the board shows
 * (`from` to `to`, e.g. 2v1's zoomed half view), with `edge` px to spare (clear of the half view's
 * 12 px edge fade). 0 when it already fits.
 */
export function spoilerShift(boardCentre: number, barWidth: number, from: number, to: number, edge = 16): number {
  const half = barWidth / 2;
  const lo = from + edge + half;
  const hi = to - edge - half;
  if (lo > hi) return (from + to) / 2 - boardCentre;
  return Math.min(Math.max(boardCentre, lo), hi) - boardCentre;
}
