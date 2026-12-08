import type { BoonPick, GameState, StreakRules } from '@pigeon-chess/game-core';
import { applyReplayAction, oldestRules, replayFrames, ruleCandidates, startReplayState } from '@pigeon-chess/game-core';
import type { SavedAction, SavedMatch } from './savedBotGames';

/**
 * Turns saved bot games back into positions. Kept apart from `savedBotGames.ts` because it
 * needs the engine, which loads with the game and not with the menu (#243).
 * The replay rules live in game-core, shared with match replays and the server (#274).
 */

/** The position the match starts from: the drafted modifiers on, first turn begun. */
export function startMatchState(
  id: string,
  prngSeed: number,
  playerModifierIds: string[],
  botModifierIds: string[],
  /** Story matches: Viktor's match relics. */
  playerRelics: string[] = [],
  /** Story matches from Tower 2: Viktor's colour at the node. The bot takes the other side. */
  playerColor: 'white' | 'black' = 'white',
  /** Story matches: a named opponent's fixed Quirk. */
  botRelics: string[] = [],
  /** The capture streak (engine/streak.ts). Missing: off (Practice). */
  streak?: StreakRules,
  /** Story matches: Viktor's match Boons, targets as White. */
  playerBoons: BoonPick[] = [],
): GameState {
  const boons = playerBoons.length ? { [playerColor]: playerBoons } : undefined;
  if (playerColor === 'black') return startReplayState(id, prngSeed, botModifierIds, playerModifierIds, { black: playerRelics, white: botRelics }, streak, undefined, boons);
  return startReplayState(id, prngSeed, playerModifierIds, botModifierIds, { white: playerRelics, black: botRelics }, streak, undefined, boons);
}

/** Applies one action, or returns null if it is not legal in this position. */
export function applyAction(state: GameState, action: SavedAction): GameState | null {
  return applyReplayAction(state, action);
}

/**
 * Rebuilds a saved match by replaying it. Returns null if any action no longer
 * applies, so a save the rules have moved past is dropped rather than played wrong.
 */
export function rebuildMatch(
  id: string,
  match: SavedMatch,
  /** When the saved game started (`SavedBotGame.startedAt`): the rules in force then are tried next. */
  startedAt?: string,
  /** The player's side (`SavedBotGame.color`). Missing: White. */
  color: 'white' | 'black' = 'white',
): GameState | null {
  // A save with no versions was made when every card in it was still on version 1
  // (saves record any changed card), so try the oldest rules first, then the ones in
  // force when it started, then today's (docs/replays.md).
  const cards = [...match.playerModifierIds, ...match.botModifierIds];
  const tries = match.rules ? [match.rules] : [oldestRules(cards), ...ruleCandidates(cards, [startedAt])];
  const black = color === 'black';
  const sides = black ? { white: match.botModifierIds, black: match.playerModifierIds } : { white: match.playerModifierIds, black: match.botModifierIds };
  const relics = black ? { black: match.relics ?? [] } : { white: match.relics ?? [] };
  for (const rules of tries) {
    const frames = replayFrames(id, match.prngSeed, sides, match.actions, relics, match.streak, rules);
    if (frames) return frames[frames.length - 1];
  }
  return null;
}
