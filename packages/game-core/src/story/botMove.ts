import { getPayoffBlocker } from '../engine/gameLoop';
import { isSeatToMovePiece } from '../engine/seats';
import type { Color, GameState, Move } from '../engine/types';
import { botSlipMove, getChickBotMove, getEggBotMove, getPigeonBotMove, STORY_NODE_BUDGET, STORY_SAFETY_MS, type PigeonBotOptions } from '../engine/bot';
import { bossScriptedMove } from '../engine/bossChoice';
import { getMagnusBotMove, MAGNUS_STORY_NODE_BUDGET, MAGNUS_STORY_SAFETY_MS } from '../engine/magnus';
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
  /**
   * A Story fight in the app: a fixed position budget instead of a time limit, so the
   * opponent is as strong on a slow phone as on a laptop (time is only a safety net).
   * Casual bots leave it off and keep their quick time limit.
   */
  story?: boolean;
}

/**
 * A Story opponent's move. A boss's scripted move comes first, when it is
 * legal: no search and no slip (tower-2.md section 9). Then a seeded slip,
 * then the bot itself.
 */
export function storyBotMove(state: GameState, color: Color, settings: StoryBotSettings): Move | null {
  // A bot that earned the streak payoff uses it at once (engine/streak.ts). It never hunts for one.
  const payoff = botPayoffMove(state, color);
  if (payoff) return payoff;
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
      ...(settings.story && settings.timeBudgetMs === undefined ? { nodeBudget: STORY_NODE_BUDGET, timeBudgetMs: STORY_SAFETY_MS } : {}),
      ...(settings.timeBudgetMs !== undefined ? { timeBudgetMs: settings.timeBudgetMs } : {}),
      ...(lean ? { lean, leanMargin } : {}),
    });
  }
  if (settings.bot === 'magnus') {
    return getMagnusBotMove(state, color, {
      ...(settings.depth ? { depth: settings.depth } : {}),
      ...(settings.story && settings.timeBudgetMs === undefined ? { nodeBudget: MAGNUS_STORY_NODE_BUDGET, timeBudgetMs: MAGNUS_STORY_SAFETY_MS } : {}),
      ...(settings.timeBudgetMs !== undefined ? { timeBudgetMs: settings.timeBudgetMs } : {}),
    });
  }
  if (settings.bot === 'egg') return getEggBotMove(state, color);
  return getChickBotMove(state, color);
}

/** The streak payoff as a move for `color`, when it may use it now. Null otherwise. */
export function botPayoffMove(state: GameState, color: Color): Move | null {
  if (state.turn !== color || !state.streak?.ready.length || getPayoffBlocker(state)) return null;
  const king = [...state.pieces.values()].find(p => p.color === color && (p.type === 'king' || p.isRealKing) && isSeatToMovePiece(state, p));
  return king ? { from: king.square, to: king.square, playerColor: color, nuke: true } : null;
}
