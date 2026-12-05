import type { Color, GameState, Move } from '../../engine/types';
import { getPigeonBotMove } from '../../engine/bot';
import { seededRandom } from '../../engine/prng';
import { resolveBossChoice, resolvePlayerChoice } from '../../engine/bossChoice';
import { applyReplayAction, startReplayState } from '../../replay/replay';
import { storyBotMove } from '../botMove';

/**
 * Plays a match for House Rule tests: Viktor (White) is a depth 1 Pigeon with
 * a seeded random tie break, the enemy (Black) brings `enemy` and plays as the
 * Story bot. `check` runs after every ply. Not part of the game.
 */
export function playHouseGame(
  seed: number,
  plies: number,
  enemy: string[],
  opts: { viktor?: string[]; check?: (before: GameState, after: GameState) => void; pick?: (s: GameState) => Move | null; viktorColor?: Color } = {},
): GameState {
  const viktor = opts.viktorColor ?? 'white';
  let state = viktor === 'white'
    ? startReplayState(`house-${seed}`, seed, opts.viktor ?? [], enemy)
    : startReplayState(`house-${seed}`, seed, enemy, opts.viktor ?? []);
  const random = seededRandom(seed * 31 + 7);
  for (let i = 0; i < plies && state.status === 'active'; i++) {
    const choice = resolveBossChoice(state) ?? resolvePlayerChoice(state);
    if (choice) {
      const next = applyReplayAction(state, { t: 'bossChoice', choice });
      if (!next) throw new Error(`boss choice refused at ply ${state.moveHistory.length}`);
      opts.check?.(state, next);
      state = next;
      continue;
    }
    const move = state.turn === viktor
      ? (opts.pick?.(state) ?? getPigeonBotMove(state, viktor, { depth: 1, timeBudgetMs: Infinity, random }))
      : storyBotMove(state, state.turn, { bot: 'pigeon', depth: 1 });
    if (!move) break;
    const next = applyReplayAction(state, { t: 'move', move });
    if (!next) throw new Error(`move refused at ply ${state.moveHistory.length}`);
    opts.check?.(state, next);
    state = next;
  }
  return state;
}
