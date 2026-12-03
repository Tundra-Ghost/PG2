import type { Color, GameState, Move } from '../engine/types';
import { botSlipMove, getChickBotMove, getEggBotMove, getPigeonBotMove, type PigeonBotOptions } from '../engine/bot';
import { bossScriptedMove } from '../engine/bossChoice';
import { getMagnusBotMove } from '../engine/magnus';
import { getArchivistState } from './boss/archivist';
import { flockLean } from './boss/flock';
import { FLOCK_TUNING } from './boss/flockData';

/** How a Story opponent plays (an NPC's bot settings). */
export interface StoryBotSettings {
  bot: 'egg' | 'chick' | 'pigeon' | 'magnus';
  /** Pigeon or Magnus search depth. */
  depth?: number;
  /** Chance of a small seeded mistake per move. */
  slip?: number;
  /** Bot lean (Tower 5): see PigeonBotOptions. */
  lean?: PigeonBotOptions['lean'];
  leanMargin?: number;
  /** Search time limit. Story uses the default; tests and the harness pass Infinity. */
  timeBudgetMs?: number;
}

/**
 * A Story opponent's move. A boss's scripted move comes first, when it is
 * legal: no search and no slip (tower-2.md section 9). Then a seeded slip,
 * then the bot itself.
 */
export function storyBotMove(state: GameState, color: Color, settings: StoryBotSettings): Move | null {
  const scripted = bossScriptedMove(state, color);
  if (scripted) return scripted;
  // The Archivist never slips in Chapter 3 (tower-2.md section 9).
  const slip = getArchivistState(state)?.chapter === 3 ? 0 : settings.slip;
  const slipped = slip ? botSlipMove(state, color, slip) : null;
  if (slipped) return slipped;
  // The Flock (Tower 5): the leading bloc's lean, unless the caller gave one.
  const lean = settings.lean ?? flockLean(state) ?? undefined;
  const leanMargin = settings.lean ? settings.leanMargin : FLOCK_TUNING.leanMargin;
  if (settings.bot === 'pigeon') {
    return getPigeonBotMove(state, color, {
      ...(settings.depth ? { depth: settings.depth } : {}),
      ...(settings.timeBudgetMs !== undefined ? { timeBudgetMs: settings.timeBudgetMs } : {}),
      ...(lean ? { lean, leanMargin } : {}),
    });
  }
  if (settings.bot === 'magnus') {
    return getMagnusBotMove(state, color, {
      ...(settings.depth ? { depth: settings.depth } : {}),
      ...(settings.timeBudgetMs !== undefined ? { timeBudgetMs: settings.timeBudgetMs } : {}),
    });
  }
  if (settings.bot === 'egg') return getEggBotMove(state, color);
  return getChickBotMove(state, color);
}
