import { ALL_MODIFIERS } from '../modifiers/data';
import type { GameFacts } from './facts';

/**
 * What unlocks each achievement (#275). Names and text live in `data.ts`.
 *
 * To add an achievement: add its card to `data.ts`, then one line to CHECKS
 * below. A check is one of:
 * - `count`: a counter reaches a goal. Counters grow from games (GAME_COUNTERS)
 *   or from stats and events (STAT_KEYS).
 * - `set`: a list of different things (modifier ids) reaches a goal (GAME_SETS).
 * - `game`: a test on one finished game.
 * Counters and sets show as progress bars; `game` checks do not.
 */

export type Check =
  | { type: 'count'; counter: string; goal: number }
  | { type: 'set'; set: string; goal: number }
  | { type: 'game'; test: (facts: GameFacts) => boolean };

/** The draft budget (draft/rules.ts BUDGET). Copied so this file stays light; a test keeps them equal. */
export const DRAFT_BUDGET = 8;

const win = (f: GameFacts) => f.result === 'win';
const add = (test: (f: GameFacts) => boolean) => (f: GameFacts, n: number) => (test(f) ? n + 1 : n);
/** Grows on a win, resets on any other result, and ignores games it does not apply to. */
const streak = (applies: (f: GameFacts) => boolean) => (f: GameFacts, n: number) => (!applies(f) ? n : win(f) ? n + 1 : 0);
const ranked = (f: GameFacts) => f.opponent === 'online' && f.ranked;

/** Counters each finished game updates. */
export const GAME_COUNTERS: Record<string, (facts: GameFacts, current: number) => number> = {
  games: add(() => true),
  wins: add(win),
  storyGames: add(f => f.matchMode === 'story'),
  quickGames: add(f => f.matchMode === 'quick'),
  draftedGames: add(f => (f.drafted?.length ?? 0) > 0),
  randomDrafts: add(f => f.usedRandom),
  pigeonStreak: streak(f => f.bot === 'pigeon'),
  onlineGames: add(f => f.opponent === 'online'),
  rankedGames: add(ranked),
  rankedStreak: streak(ranked),
  bulletWins: add(f => win(f) && f.timeControl === 'bullet'),
};

/** Lists of different modifier ids each finished game adds to. */
export const GAME_SETS: Record<string, (facts: GameFacts) => string[]> = {
  played: f => f.modifiers,
  wonWith: f => (win(f) ? f.drafted ?? [] : []),
};

/**
 * Counters set from outside a game. A stat only ever goes up.
 * `replaysWatched` is the hook the replay viewer calls (#274).
 */
export const STAT_KEYS = ['elo', 'friends', 'daysOn', 'replaysWatched'] as const;
export type StatKey = (typeof STAT_KEYS)[number];

/**
 * Counters that can go back down (a run of wins). A merge never raises one the
 * other side already has, so an old copy can't bring back a broken run.
 */
export const STREAK_COUNTERS: readonly string[] = ['pigeonStreak', 'rankedStreak'];

/**
 * Counters only the server may set for an account: a browser's copy of these is
 * never merged in, so online results can't be faked.
 */
export const SERVER_ONLY_COUNTERS: readonly string[] = ['onlineGames', 'rankedGames', 'rankedStreak', 'elo', 'friends'];

export const CHECKS: Record<string, Check> = {
  ach_first_flight: { type: 'count', counter: 'games', goal: 1 },
  ach_first_win: { type: 'count', counter: 'wins', goal: 1 },
  ach_story_runner: { type: 'count', counter: 'storyGames', goal: 5 },
  ach_quick_draw: { type: 'count', counter: 'quickGames', goal: 5 },
  ach_ten_games: { type: 'count', counter: 'games', goal: 10 },
  ach_three_wins: { type: 'count', counter: 'wins', goal: 3 },
  ach_modifier_drafter: { type: 'count', counter: 'draftedGames', goal: 3 },
  ach_returning_pigeon: { type: 'count', counter: 'daysOn', goal: 7 },

  ach_flawless_feathers: { type: 'game', test: f => win(f) && f.piecesLost === 0 },
  ach_comeback_coo: { type: 'game', test: f => win(f) && f.maxDeficit >= 10 },
  ach_fowl_play: { type: 'game', test: f => f.enPassant > 0 },
  ach_knightmare: { type: 'game', test: f => f.promotions.includes('knight') },
  ach_pawn_parade: { type: 'game', test: f => f.promotions.length >= 3 },
  ach_quick_peck: { type: 'game', test: f => win(f) && f.ending === 'checkmate' && f.myMoves <= 15 },
  ach_last_bird: { type: 'game', test: f => win(f) && f.piecesLeft === 2 },
  ach_stale_bread: { type: 'game', test: f => f.result === 'draw' && f.drawReason === 'stalemate' },

  ach_full_deck: { type: 'set', set: 'played', goal: ALL_MODIFIERS.length },
  ach_collector: { type: 'set', set: 'wonWith', goal: 25 },
  ach_big_spender: { type: 'game', test: f => (f.drafted?.length ?? 0) > 0 && f.draftCost === DRAFT_BUDGET },
  ach_bare_beak: { type: 'game', test: f => win(f) && f.drafted !== null && f.draftCost <= 0 },
  ach_leap_of_faith: { type: 'game', test: f => win(f) && f.usedRandom },
  ach_feeling_lucky: { type: 'count', counter: 'randomDrafts', goal: 10 },
  ach_fog_walker: { type: 'game', test: f => win(f) && f.fog },
  ach_curse_breaker: { type: 'game', test: f => win(f) && f.cursed },

  ach_chick_chaser: { type: 'game', test: f => win(f) && f.bot === 'chick' },
  ach_pigeon_plucker: { type: 'game', test: f => win(f) && f.bot === 'pigeon' },
  ach_pecking_order: { type: 'count', counter: 'pigeonStreak', goal: 5 },

  ach_first_contact: { type: 'count', counter: 'onlineGames', goal: 1 },
  ach_ranked_debut: { type: 'count', counter: 'rankedGames', goal: 5 },
  ach_ladder_climber: { type: 'count', counter: 'elo', goal: 1400 },
  ach_city_master: { type: 'count', counter: 'elo', goal: 1600 },
  ach_hot_streak: { type: 'count', counter: 'rankedStreak', goal: 5 },

  ach_photo_finish: { type: 'game', test: f => win(f) && f.clockLeftMs !== null && f.clockLeftMs < 1000 },
  ach_bullet_proof: { type: 'count', counter: 'bulletWins', goal: 10 },
  ach_flag_bearer: { type: 'game', test: f => win(f) && f.ending === 'timeout' },

  ach_flock_together: { type: 'count', counter: 'friends', goal: 3 },
  ach_challenge_accepted: { type: 'game', test: f => f.opponent === 'online' && f.friendChallenge },

  ach_instant_replay: { type: 'count', counter: 'replaysWatched', goal: 5 },
  ach_dynamic_duo: { type: 'game', test: f => win(f) && f.twoVsOne === true },
  ach_second_wind: { type: 'game', test: f => f.partnerRevived === true },
};

/** Achievements whose check reads a server-only counter, or only an online game can pass. */
export const SERVER_ONLY_ACHIEVEMENTS: readonly string[] = [
  ...Object.entries(CHECKS)
    .filter(([, check]) => check.type === 'count' && SERVER_ONLY_COUNTERS.includes(check.counter))
    .map(([id]) => id),
  'ach_challenge_accepted',
];
