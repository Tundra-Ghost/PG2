import type { Color, GameState, Square } from '../engine/types';
import { appendGameEvent, cloneState } from '../engine/gameLoop';
import { markRelicUsed, MATCH_RELICS, relicEventId } from '../engine/relics';

/**
 * Wellington Boots (Story relic, tower-3.md section 7): the first time each
 * match one of your pieces would be stopped or slowed by terrain, it is not.
 * A terrain rule lets the move through while `bootsReady` holds, then calls
 * this after the move to use the Boots up.
 */
export function useBoots(state: GameState, color: Color, square: Square, what: string): GameState {
  const next = cloneState(state);
  markRelicUsed(next, color, MATCH_RELICS.wellingtonBoots);
  return appendGameEvent(next, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: relicEventId(MATCH_RELICS.wellingtonBoots),
    title: 'Wellington Boots',
    message: `Wellington Boots: the piece on ${square} walks through the ${what}. Used up for this match.`,
    squares: [square],
  });
}
