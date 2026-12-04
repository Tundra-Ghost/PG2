import type { FirstKey, PersonalRecordKey } from './totals';

/** How a record's value reads. */
export type RecordUnit = 'moves' | 'plies' | 'ms' | 'points' | 'games' | 'elo' | 'count';

/** Player-facing names for records and firsts. Shared by the server and the Stats screen. */
export const RECORD_LABELS: Record<PersonalRecordKey, { label: string; unit: RecordUnit; rankedOnly?: boolean }> = {
  fastestWinMoves: { label: 'Fastest win', unit: 'moves' },
  fastestWinMs: { label: 'Quickest win on the clock', unit: 'ms' },
  longestGame: { label: 'Longest game', unit: 'plies' },
  longestGameMs: { label: 'Longest game on the clock', unit: 'ms' },
  longestRanked: { label: 'Longest ranked game', unit: 'plies', rankedOnly: true },
  shortestRanked: { label: 'Shortest ranked game', unit: 'plies', rankedOnly: true },
  biggestComeback: { label: 'Biggest comeback', unit: 'points' },
  biggestSwing: { label: 'Biggest material swing', unit: 'points' },
  mostCaptures: { label: 'Most captures in a game', unit: 'count' },
  mostChecks: { label: 'Most checks in a game', unit: 'count' },
  mostPromotions: { label: 'Most promotions in a game', unit: 'count' },
  mostEvents: { label: 'Most card events in a game', unit: 'count' },
  longestWinStreak: { label: 'Longest win streak', unit: 'games' },
  longestRankedWinStreak: { label: 'Longest ranked win streak', unit: 'games', rankedOnly: true },
  peakElo: { label: 'Peak ELO', unit: 'elo', rankedOnly: true },
  bestWin: { label: 'Best win (opponent ELO)', unit: 'elo', rankedOnly: true },
  biggestEloGain: { label: 'Biggest ELO gain', unit: 'elo', rankedOnly: true },
  fastestBossWin: { label: 'Fastest boss win', unit: 'moves' },
  mostGamesInADay: { label: 'Most games in one day', unit: 'games' },
};

/** Records shown game-wide. The rest stay personal. */
export const GAME_RECORD_KEYS: readonly PersonalRecordKey[] = [
  'fastestWinMoves', 'fastestWinMs', 'longestGame', 'longestRanked', 'shortestRanked', 'biggestComeback', 'biggestSwing',
  'mostCaptures', 'mostChecks', 'longestWinStreak', 'longestRankedWinStreak', 'peakElo', 'bestWin', 'fastestBossWin',
];

export const FIRST_LABELS: Record<FirstKey, string> = {
  'first-ranked-win': 'First ranked win',
  'elo-1500': 'First to 1500 ELO',
  'elo-1800': 'First to 1800 ELO',
  'elo-2000': 'First to 2000 ELO',
  'elo-2200': 'First to 2200 ELO',
  'boss-prodigy': 'First to beat Wren',
  'boss-archivist': 'First to beat the Archivist',
  'boss-groundskeeper': 'First to beat the Groundskeeper',
  'boss-diplomat': 'First to beat the Diplomat',
  'boss-flock': 'First to beat the Flock',
  'all-towers': 'First to clear all five Towers',
  'all-cards-drafted': 'First to draft all 100 cards',
  'all-cards-won': 'First to win with all 100 cards',
  'games-100': 'First to 100 games',
  'games-1000': 'First to 1000 games',
  'win-streak-10': 'First 10-game win streak',
  'lone-king-win': 'First win with only the King left',
  'pawn-mate': 'First checkmate by a pawn',
  'castle-mate': 'First checkmate by castling',
};

/** Shown in place of a player's name when they hide their stats. */
export const HIDDEN_NAME = 'A pigeon';

export type StatsVisibility = 'summary' | 'full' | 'hidden';
export const STATS_VISIBILITY: readonly StatsVisibility[] = ['summary', 'full', 'hidden'];
