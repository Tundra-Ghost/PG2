import type { Color } from './types';

/** The parts of a position that say how many moves were played. */
export interface MoveCountPosition {
  turn: Color;
  flags: { fullMoveNumber: number };
  /** Only the last entry's colour is read: it spots White partway through an extra turn. */
  moveHistory?: readonly { move: { playerColor: Color } }[];
}

/**
 * Full moves played, as chess counts them: one by White and one by Black.
 * The position's own counter already skips Ctrl+Z, extra turns and taken-over
 * turns, so this is right where counting recorded moves overcounts.
 * White to move normally means White's move of this round has not started yet,
 * unless White just moved and is moving again on an extra turn.
 */
export function fullMovesPlayed(position: MoveCountPosition): number {
  const last = position.moveHistory?.[position.moveHistory.length - 1];
  const whiteMidTurn = last?.move.playerColor === 'white';
  const notStarted = position.turn === 'white' && !whiteMidTurn;
  return Math.max(0, position.flags.fullMoveNumber - (notStarted ? 1 : 0));
}
