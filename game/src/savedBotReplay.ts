import type { GameState } from '@pigeon-chess/game-core';
import { canCtrlZ, chessEngine, ctrlZ, flagOnTime, modifierRegistry, touchPiece } from '@pigeon-chess/game-core';
import type { SavedAction, SavedMatch } from './savedBotGames';

/**
 * Turns saved bot games back into positions. Kept apart from `savedBotGames.ts` because it
 * needs the engine, which loads with the game and not with the menu (#243).
 */

/** The position the match starts from: the drafted modifiers on, first turn begun. */
export function startMatchState(
  id: string,
  prngSeed: number,
  playerModifierIds: string[],
  botModifierIds: string[],
): GameState {
  let state: GameState = { ...chessEngine.getInitialState(), id, prngSeed, prngState: prngSeed };
  if (playerModifierIds.length > 0 || botModifierIds.length > 0) {
    state = chessEngine.activateDraftModifiers(state, [
      ...playerModifierIds.map(modId => ({ id: modId, sourceColor: 'white' as const })),
      ...botModifierIds.map(modId => ({ id: modId, sourceColor: 'black' as const })),
    ]);
  }
  return chessEngine.beginTurn(state);
}

/** Applies one action, or returns null if it is not legal in this position. */
export function applyAction(state: GameState, action: SavedAction): GameState | null {
  if (state.status !== 'active') return null;
  if (action.t === 'move') {
    if (!chessEngine.validateMove(state, action.move).valid) return null;
    return chessEngine.applyMove(state, action.move);
  }
  if (action.t === 'shoo') {
    return chessEngine.canShooGerald(state) ? chessEngine.shooGerald(state) : null;
  }
  if (action.t === 'undo') return canCtrlZ(state) ? ctrlZ(state) : null;
  if (action.t === 'flag') return flagOnTime(state, action.color);
  const next = touchPiece(state, action.square);
  return next === state ? null : next;
}

/**
 * Rebuilds a saved match by replaying it. Returns null if any action no longer
 * applies, so a save the rules have moved past is dropped rather than played wrong.
 */
export function rebuildMatch(id: string, match: SavedMatch): GameState | null {
  // A card this build no longer has would replay as a different game.
  const ids = [...match.playerModifierIds, ...match.botModifierIds];
  if (ids.some(modId => !modifierRegistry.get(modId))) return null;
  try {
    let state = startMatchState(id, match.prngSeed, match.playerModifierIds, match.botModifierIds);
    for (const action of match.actions) {
      const next = applyAction(state, action);
      if (!next) return null;
      state = next;
    }
    return state;
  } catch {
    return null;
  }
}
