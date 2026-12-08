import type { BoonPick, GameState, StreakRules } from '@pigeon-chess/game-core';
import { applyReplayAction, replayFrames, ruleCandidates, startReplayState } from '@pigeon-chess/game-core';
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
  /** When the saved game started (`SavedBotGame.startedAt`): its rules are tried first for a save with none. */
  startedAt?: string,
): GameState | null {
  // A save from before rules versions: try the rules in force when it started, then today's, then the oldest
  // (docs/replays.md). A card whose starting setup changed replays any save with no moves, so the order matters.
  const tries = match.rules ? [match.rules] : ruleCandidates([...match.playerModifierIds, ...match.botModifierIds], [startedAt]);
  for (const rules of tries) {
    const frames = replayFrames(id, match.prngSeed, { white: match.playerModifierIds, black: match.botModifierIds }, match.actions, { white: match.relics ?? [] }, match.streak, rules);
    if (frames) return frames[frames.length - 1];
  }
  return null;
}
