import type { Color } from './types';

/** The parts of a position that say how many moves were played. */
export interface MoveCountPosition {
  turn: Color;
  flags: { fullMoveNumber: number };
}

/**
 * Full moves played, as chess counts them: one by White and one by Black.
 * The position's own counter already skips Ctrl+Z, extra turns and taken-over
 * turns, so this is right where counting recorded moves overcounts.
 */
export function fullMovesPlayed(position: MoveCountPosition): number {
  return Math.max(0, position.flags.fullMoveNumber - (position.turn === 'white' ? 1 : 0));
}
