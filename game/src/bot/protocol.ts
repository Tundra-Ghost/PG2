import { botSlipMove, getChickBotMove, getEggBotMove, getPigeonBotMove, type Color, type GameState, type Move } from '@pigeon-chess/game-core';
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

/** Bots without their own engine yet play as Chick. */
export function pickBotMove(bot: BotId, state: GameState, color: Color, depth?: number, slip?: number): Move | null {
  const slipped = slip ? botSlipMove(state, color, slip) : null;
  if (slipped) return slipped;
  if (bot === 'pigeon') return getPigeonBotMove(state, color, depth ? { depth } : {});
  if (bot === 'egg') return getEggBotMove(state, color);
  return getChickBotMove(state, color);
}
