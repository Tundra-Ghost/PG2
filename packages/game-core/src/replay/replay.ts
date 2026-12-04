import type { Color, GameState } from '../engine/types';
import { chessEngine } from '../engine/ChessEngine';
import { drawByAgreement, flagOnTime, resign } from '../engine/result';
import { modifierRegistry } from '../modifiers/registry';
import { touchPiece } from '../modifiers/definitions/commitment-issues';
import { canCtrlZ, ctrlZ } from '../modifiers/definitions/ctrl-z';
import { matchWinner, type ReplayAction } from './record';
import { withRelics } from '../engine/relics';
import { withStreak, type StreakRules } from '../engine/streak';
import { applyBossChoice, pendingBossChoice } from '../engine/bossChoice';

/** Plays match records and saved games back through the engine (#274). The shape is in `record.ts`. */

/** The position a match starts from: the drafted cards on, first turn begun. */
export function startReplayState(
  id: string,
  prngSeed: number,
  whiteModifierIds: string[],
  blackModifierIds: string[],
  relics: Partial<Record<Color, readonly string[]>> = {},
  /** The capture streak (engine/streak.ts). Missing: off. */
  streak?: StreakRules,
): GameState {
  let state: GameState = withStreak(withRelics({ ...chessEngine.getInitialState(), id, prngSeed, prngState: prngSeed }, relics), streak);
  if (whiteModifierIds.length > 0 || blackModifierIds.length > 0) {
    state = chessEngine.activateDraftModifiers(state, [
      ...whiteModifierIds.map(modId => ({ id: modId, sourceColor: 'white' as const })),
      ...blackModifierIds.map(modId => ({ id: modId, sourceColor: 'black' as const })),
    ]);
  }
  return chessEngine.beginTurn(state);
}

/** Applies one action, or returns null if it is not legal in this position. */
export function applyReplayAction(state: GameState, action: ReplayAction): GameState | null {
  if (state.status !== 'active') return null;
  // A waiting boss choice comes first (engine/bossChoice.ts): no move, shoo, touch or undo before it.
  if ((action.t === 'move' || action.t === 'shoo' || action.t === 'touch' || action.t === 'undo') && pendingBossChoice(state)) return null;
  switch (action.t) {
    case 'move':
      if (!chessEngine.validateMove(state, action.move).valid) return null;
      return chessEngine.applyMove(state, action.move);
    case 'shoo':
      return chessEngine.canShooGerald(state) ? chessEngine.shooGerald(state) : null;
    case 'undo':
      return canCtrlZ(state) ? ctrlZ(state) : null;
    case 'flag':
      return flagOnTime(state, action.color);
    case 'resign':
      return resign(state, action.color);
    case 'draw':
      return drawByAgreement(state);
    case 'abandon':
      return { ...state, status: 'abandoned' };
    case 'bossChoice':
      return applyBossChoice(state, action.choice);
    case 'touch': {
      const next = touchPiece(state, action.square);
      return next === state ? null : next;
    }
    default:
      return null;
  }
}

/**
 * Every position of a match, start first: frame i is the board after i
 * actions. Null if a card is missing from this build or an action no longer
 * applies, so a record the rules have moved past is never shown wrong.
 */
export function replayFrames(
  id: string,
  prngSeed: number,
  modifiers: Record<Color, string[]>,
  actions: readonly ReplayAction[],
  relics: Partial<Record<Color, readonly string[]>> = {},
  streak?: StreakRules,
): GameState[] | null {
  const ids = [...modifiers.white, ...modifiers.black];
  if (ids.some(modId => !modifierRegistry.get(modId))) return null;
  try {
    let state = startReplayState(id, prngSeed, modifiers.white, modifiers.black, relics, streak);
    const frames = [state];
    for (const action of actions) {
      const next = applyReplayAction(state, action);
      if (!next) return null;
      state = next;
      frames.push(state);
    }
    return frames;
  } catch {
    return null;
  }
}

/** Who won, also for an abandoned game: the side that stopped moving loses. */
export function replayWinner(state: GameState): Color | 'draw' | null {
  return matchWinner(state);
}

/**
 * The last position of a match only, without keeping every frame (stats backfill).
 * Null when replayFrames would be.
 */
export function replayFinalState(
  id: string,
  prngSeed: number,
  modifiers: Record<Color, string[]>,
  actions: readonly ReplayAction[],
  relics: Partial<Record<Color, readonly string[]>> = {},
): GameState | null {
  const ids = [...modifiers.white, ...modifiers.black];
  if (ids.some(modId => !modifierRegistry.get(modId))) return null;
  try {
    let state = startReplayState(id, prngSeed, modifiers.white, modifiers.black, relics);
    for (const action of actions) {
      const next = applyReplayAction(state, action);
      if (!next) return null;
      state = next;
    }
    return state;
  } catch {
    return null;
  }
}
