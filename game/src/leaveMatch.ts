import type { GameState } from '@pigeon-chess/game-core';

/**
 * True when leaving the match now would record a loss and the player keeps
 * the Confirm Before Resign setting on, so the game should ask first.
 */
export function shouldAskBeforeLeaving(input: {
  confirmResign: boolean;
  hasProfile: boolean;
  state: Pick<GameState, 'id' | 'status' | 'moveHistory'>;
  recordedIds: ReadonlySet<string>;
  /** Your side against a bot. Only your own moves count: as Black the bot has moved before you touch a piece. */
  you?: 'white' | 'black';
  /** New game mid-match: always ask before throwing away an unfinished game, whatever the setting. */
  always?: boolean;
}): boolean {
  const { confirmResign, hasProfile, state, recordedIds, you, always } = input;
  if (!always && (!confirmResign || !hasProfile)) return false;
  if (state.status !== 'active' || !movedYet(state, you)) return false;
  return !recordedIds.has(state.id);
}

/** True once you have moved (any move at all in a game with no "you", such as local play). */
export function movedYet(state: Pick<GameState, 'moveHistory'>, you?: 'white' | 'black'): boolean {
  return you ? state.moveHistory.some(record => record.pieceMoved.color === you) : state.moveHistory.length > 0;
}
