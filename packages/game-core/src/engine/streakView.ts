import type { Color, GameState } from './types';
import { ALL_MODIFIERS } from '../modifiers/data';

/**
 * The rule-free parts of the capture streak (engine/streak.ts), safe for the menu
 * bundle (game/src/gameCoreLite.ts): constants and readers only.
 */

/** 'show': the counter only (Story boss fights). 'on': counter and payoff. Absent state: off. */
export type StreakRules = 'show' | 'on';

/** Captures in a row that earn the payoff. */
export const STREAK_GOAL = 25;
/** The counter shows from this many up. */
export const STREAK_SHOWN_FROM = 5;

export interface StreakState {
  rules: StreakRules;
  /** Current streak per player: a colour, or a seat in 2v1. */
  count: Record<string, number>;
  /** Longest streak per player this game. */
  best: Record<string, number>;
  /** Players who earned the payoff and have not used it. */
  ready: string[];
  /** Players who used it. */
  used: string[];
  /** The player whose payoff ended the game. */
  calledBy?: string;
}

const FOG_IDS: ReadonlySet<string> = new Set(ALL_MODIFIERS.filter(card => card.category === 'D').map(card => card.id));

export function getStreak(state: Pick<GameState, 'streak'>, key: string): number {
  return state.streak?.count[key] ?? 0;
}

export function getBestStreak(state: Pick<GameState, 'streak'>, key: string): number {
  return state.streak?.best[key] ?? 0;
}

/** Fog of War cards (Category D) in the match hide the opponent's counter: a reset could give away a loss you could not see. */
export function isStreakFogged(state: Pick<GameState, 'activeModifiers'>): boolean {
  return state.activeModifiers.some(mod => FOG_IDS.has(mod.id));
}

/** True when `key` plays on `color`'s side. */
export function keyIsColor(key: string, color: Color): boolean {
  if (key === 'white' || key === 'black') return key === color;
  return (key === 'bot' ? 'black' : 'white') === color;
}
