import { storyBotMove, type Color, type GameState, type Move } from '@pigeon-chess/game-core';
import type { BotId } from '../opponents';

export interface BotRequest {
  id: number;
  bot: BotId;
  color: Color;
  state: GameState;
  /** Pigeon search depth for Story opponents. Unset uses the bot's own. */
  depth?: number;
  /** Chance of a small seeded mistake per move (Story opponents). */
  slip?: number;
}

export interface BotReply {
  id: number;
  move: Move | null;
}

/**
 * Bots without their own engine yet play as Chick. A Story boss's scripted
 * move comes first when it is legal, then a seeded slip (game-core storyBotMove).
 */
export function pickBotMove(bot: BotId, state: GameState, color: Color, depth?: number, slip?: number): Move | null {
  const engine = bot === 'pigeon' || bot === 'egg' ? bot : 'chick';
  return storyBotMove(state, color, { bot: engine, ...(depth ? { depth } : {}), ...(slip ? { slip } : {}) });
}
