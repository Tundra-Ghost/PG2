import { resolveBossChoice, storyBotMove, type BossChoice, type Color, type GameState, type Move } from '@pigeon-chess/game-core';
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
  /** A Story fight: a fixed search budget, so the opponent is as strong on every device. */
  story?: boolean;
}

export interface BotReply {
  id: number;
  move: Move | null;
  /** For a `kind: 'bossChoice'` request: the boss's choice (a Script), or null. */
  choice?: BossChoice | null;
}

/** Story bosses: work out a waiting boss choice (the Archivist's Script) off the page. */
export interface BossChoiceRequest {
  id: number;
  kind: 'bossChoice';
  state: GameState;
}

export function pickBossChoice(state: GameState): BossChoice | null {
  return resolveBossChoice(state);
}

/**
 * Magnus, Pigeon and Egg have their own engines; Chick is the rest. A Story boss's scripted
 * move comes first when it is legal, then a seeded slip (game-core storyBotMove).
 */
export function pickBotMove(bot: BotId, state: GameState, color: Color, depth?: number, slip?: number, story = false): Move | null {
  const engine = bot === 'pigeon' || bot === 'egg' || bot === 'magnus' ? bot : 'chick';
  return storyBotMove(state, color, { bot: engine, ...(depth ? { depth } : {}), ...(slip ? { slip } : {}), ...(story ? { story } : {}) });
}
