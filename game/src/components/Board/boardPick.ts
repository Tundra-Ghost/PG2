import type { Square } from '@pigeon-chess/game-core';

/** A tap during a Napkin pick: a highlighted square is picked, any other square gets the hint. Never a move. */
export function tapPick(pick: BoardPick, square: Square, onInfo?: (message: string) => void): void {
  if (pick.squares.includes(square)) pick.onPick(square);
  else onInfo?.(pick.hint);
}

/** A Story Napkin's target pick on the board (see `pick`). */
export interface BoardPick {
  squares: readonly Square[];
  onPick: (square: Square) => void;
  /** Said when another square is tapped. */
  hint: string;
}
