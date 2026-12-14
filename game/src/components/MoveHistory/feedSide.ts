import type { Color } from '@pigeon-chess/game-core';

/**
 * Which side of the Moves and chat feed a move sits on (#315). Your moves go
 * on your side, like your chat, whichever colour you play. A local game with
 * no viewer keeps White on the player side.
 */
export function moveFeedSide(moveColor: Color, viewerColor: Color | undefined): 'player' | 'opponent' {
  return moveColor === (viewerColor ?? 'white') ? 'player' : 'opponent';
}
