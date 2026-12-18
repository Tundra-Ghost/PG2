import type { GameState } from '@pigeon-chess/game-core';
import { COUNTDOWN_SECONDS, RESULT_TAP_GUARD_MS, SKIP_AFTER_MS } from './streakText';

export const finishAt = COUNTDOWN_SECONDS * 1000;
export const fadeMs = 400;

export function endedByPayoff(state: GameState) {
  const last = state.moveHistory.at(-1);
  return state.status !== 'active' && !!state.streak?.calledBy && last?.move.nuke === true;
}

// Everything follows one timeline, even when the renderer misses a beat.
// Never attach input handlers to the result card until the guard elapses.
export function beatAt(ms: number) {
  const count = Math.max(0, Math.ceil((finishAt - Math.max(0, ms)) / 1000));
  const phase =
    ms < finishAt
      ? 'count'
      : ms < finishAt + fadeMs
        ? 'bloom'
        : ms < finishAt + fadeMs + RESULT_TAP_GUARD_MS
          ? 'guard'
          : 'end';
  return { count, phase, canSkip: phase === 'count' && ms >= SKIP_AFTER_MS };
}
