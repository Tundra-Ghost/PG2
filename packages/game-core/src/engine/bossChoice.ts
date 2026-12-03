import type { Color, GameState, Move } from './types';
import type { BossChoiceRequest } from '../modifiers/types';
import { modifierRegistry } from '../modifiers/registry';
import { chessEngine } from './ChessEngine';

/**
 * Boss choices (docs/story/README.md section 13, Track D). Some Story bosses
 * decide things the rules cannot recompute cheaply, such as the Archivist's
 * Script from his bot's search. The decision is made once, outside the rules
 * (the client's bot worker, or the player), and stored in the match record as
 * a `bossChoice` action. Replays apply the stored choice, so they never run a
 * search and never depend on a phone's speed.
 */

/** The data of a `bossChoice` replay action. */
export interface BossChoice {
  /** The boss modifier the choice is for. */
  id: string;
  data: unknown;
}

/** Largest JSON a choice may hold, so a sent record stays small. */
export const BOSS_CHOICE_MAX_JSON = 4000;

/** The choice the match waits for, or null. Only one boss waits at a time. */
export function pendingBossChoice(state: GameState): BossChoiceRequest | null {
  if (state.status !== 'active') return null;
  for (const inst of state.activeModifiers) {
    const request = modifierRegistry.get(inst.id)?.bossChoicePending?.(state);
    if (request) return request;
  }
  return null;
}

/** A choice of the right shape and size. */
export function isBossChoice(value: unknown): value is BossChoice {
  const choice = value as BossChoice | null;
  if (!choice || typeof choice !== 'object' || typeof choice.id !== 'string' || choice.id.length > 60) return false;
  try {
    const json = JSON.stringify(choice.data);
    return json !== undefined && json.length <= BOSS_CHOICE_MAX_JSON;
  } catch {
    return false;
  }
}

/** Applies a choice, or returns null if nothing of that boss is waiting or the data does not fit. */
export function applyBossChoice(state: GameState, choice: BossChoice): GameState | null {
  if (!isBossChoice(choice)) return null;
  const request = pendingBossChoice(state);
  if (!request || request.id !== choice.id) return null;
  const def = modifierRegistry.get(choice.id);
  const data = JSON.parse(JSON.stringify(choice.data)) as unknown;
  return def?.onBossChoice?.(state, data) ?? null;
}

/** Boss choice makers by boss id: they compute the data for a `by: 'bot'` request (slow: a search). */
const resolvers = new Map<string, (state: GameState, request: BossChoiceRequest) => unknown>();

export function registerBossChoiceResolver(id: string, resolve: (state: GameState, request: BossChoiceRequest) => unknown): void {
  resolvers.set(id, resolve);
}

/**
 * Stand-ins for a player's choice (a Treaty answer), for simulated runs and
 * balance runs only. A real player always chooses on the screen.
 */
const proxies = new Map<string, (state: GameState, request: BossChoiceRequest) => unknown>();

export function registerBossChoiceProxy(id: string, choose: (state: GameState, request: BossChoiceRequest) => unknown): void {
  proxies.set(id, choose);
}

/** A simple player's answer to the waiting player choice, or null. */
export function resolvePlayerChoice(state: GameState): BossChoice | null {
  const request = pendingBossChoice(state);
  if (!request || request.by !== 'player') return null;
  const choose = proxies.get(request.id);
  if (!choose) return null;
  return { id: request.id, data: choose(state, request) };
}

/**
 * Computes the waiting bot choice. The client runs this in its bot worker,
 * tests and the balance harness call it inline. Null when nothing waits or
 * the player must choose.
 */
export function resolveBossChoice(state: GameState): BossChoice | null {
  const request = pendingBossChoice(state);
  if (!request || request.by !== 'bot') return null;
  const resolve = resolvers.get(request.id);
  if (!resolve) return null;
  return { id: request.id, data: resolve(state, request) };
}

/** The move a boss must play now (its Script), if it is legal. Bots play it without searching or slipping. */
export function bossScriptedMove(state: GameState, color: Color): Move | null {
  if (state.status !== 'active' || state.turn !== color) return null;
  for (const inst of state.activeModifiers) {
    const move = modifierRegistry.get(inst.id)?.scriptedMove?.(state, color);
    if (move && chessEngine.validateMove(state, move).valid) return move;
  }
  return null;
}
