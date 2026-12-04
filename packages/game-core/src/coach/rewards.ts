import type { GameFacts } from '../achievements/facts';
import type { CoachTrack } from './save';

/**
 * Track rewards (docs/design/tutorial-coach.md, open question 4, approved):
 * the "Graduate" title and a whistle for each track. A browser never reports
 * these items itself. The server grants them when it sees the graduation match,
 * a bot game it already counts (apps/server/src/progression.ts). A guest's
 * browser applies the same rule to its own copy.
 */
export const COACH_REWARDS: Readonly<Record<CoachTrack, readonly string[]>> = {
  modifiers: ['title:graduate', 'frame:graduate', 'avatar:park_whistle'],
  basics: ['title:graduate', 'frame:graduate', 'avatar:tin_whistle'],
};

/** Moves a graduation match needs before it counts: a real game, not a quick resign. */
export const GRADUATION_MIN_MOVES = 5;

/** The items a finished game earns, if it is a graduation match. Empty otherwise. */
export function coachGraduationRewards(facts: GameFacts): string[] {
  const track = facts.coachTrack;
  if (track !== 'modifiers' && track !== 'basics') return [];
  if (facts.opponent !== 'bot' || facts.bot !== 'chick' || facts.matchMode !== 'quick' || facts.ranked) return [];
  if (facts.ending === 'active' || facts.ending === 'abandoned') return [];
  if (facts.myMoves < GRADUATION_MIN_MOVES) return [];
  // Modifier School graduates with a drafted game; Chess Basics with plain chess.
  if (track === 'modifiers' && !(facts.drafted && facts.drafted.length > 0)) return [];
  if (track === 'basics' && facts.modifiers.length > 0) return [];
  return [...COACH_REWARDS[track]];
}
