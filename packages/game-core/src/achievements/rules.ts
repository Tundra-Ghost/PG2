import { ALL_MODIFIERS, FIRST_HUNDRED_IDS } from '../modifiers/data';
import { COLLECTION, FRAME_ITEMS, MYTHIC_HOARD_GOAL, PIGEON_PAGE_ITEMS } from '../collection/catalog';
import { ACHIEVEMENTS, STRONG_BOTS, UNANNOUNCED_ACHIEVEMENTS, type AchievementDefinition, type GameScope } from './data';
import type { GameFacts } from './facts';
import { coachGraduationRewards } from '../coach/rewards';

/** A curse (Category B): it is always brought and uses no slot. */
const CURSE_IDS = new Set(ALL_MODIFIERS.filter(card => card.category === 'B').map(card => card.id));
const isCurseId = (id: string) => CURSE_IDS.has(id);

/**
 * What unlocks each achievement (#275). Names, text and which games count
 * (`where`) live in `data.ts`.
 *
 * To add an achievement: add its card to `data.ts`, then one line to CHECKS.
 * A check is one of:
 * - `tally`: count games that pass `counts` until `goal`.
 * - `streak`: wins in a row among games that pass `applies`; any other result resets it.
 * - `collect`: different ids (modifiers) from games, until `goal`.
 * - `game`: one finished game passes `test`.
 * - `stat`: a stat set from outside a game (ELO, friends) reaches `goal`.
 * Only games allowed by the card's `where` feed its check. Tallies, streaks,
 * collections and stats show progress bars; `game` checks do not.
 */
export type Check =
  | { type: 'tally'; goal: number; counts: (facts: GameFacts) => boolean }
  | { type: 'streak'; goal: number; applies: (facts: GameFacts) => boolean }
  | { type: 'collect'; goal: number; items: (facts: GameFacts) => string[] }
  | { type: 'game'; test: (facts: GameFacts) => boolean }
  | { type: 'stat'; key: StatKey; goal: number }
  | { type: 'unlocks'; goal: number; category?: AchievementDefinition['category'] };

/**
 * Counters set from outside a game. A stat only ever goes up.
 * `replaysWatched` is the hook the replay viewer calls (#274).
 */
export const STAT_KEYS = [
  'elo',
  'friends',
  'daysOn',
  'replaysWatched',
  // Mastery and Collection (docs/progression.md section 6), from collection/stats.ts.
  'masteryMaxLevel',
  'masteryLevel5Count',
  'masteryCategoriesAt3',
  'masteryCurseAt5',
  'trinketsSocketed',
  'itemsFound',
  'itemsCollected',
  'boardsCollected',
  'fullSets',
  'eventItems',
  'avatarSlotsFilled',
  'masteryLevel3Count',
  /** Different built-in puzzles solved, counted in the browser. */
  'puzzlesSolved',
  // Uber-rare goals (docs/progression.md section 4), from collection/stats.ts.
  'mythicsHeld',
  'framesHeld',
  'pigeonPageHeld',
  // Story (docs/progression.md section 4): the lowest best clear Madness over all five Towers, from checked runs.
  'towersMadnessFloor',
] as const;
export type StatKey = (typeof STAT_KEYS)[number];

/** Board themes Floor Plan needs: every one not itself an achievement reward (Gilded Gerald is Floor Plan's own). */
export const FLOOR_PLAN_BOARDS: readonly string[] = COLLECTION.filter(item => item.kind === 'board' && item.source.type !== 'achievement').map(item => item.id);
const BOARD_COUNT = FLOOR_PLAN_BOARDS.length;

/** The draft budget (draft/rules.ts BUDGET). Copied so this file stays light; a test keeps them equal. */
export const DRAFT_BUDGET = 8;

const win = (f: GameFacts) => f.result === 'win';
const always = () => true;

export const CHECKS: Record<string, Check> = {
  ach_first_flight: { type: 'tally', goal: 1, counts: always },
  ach_first_win: { type: 'tally', goal: 1, counts: win },
  ach_story_runner: { type: 'tally', goal: 5, counts: always },
  ach_quick_draw: { type: 'tally', goal: 5, counts: always },
  ach_ten_games: { type: 'tally', goal: 10, counts: always },
  ach_three_wins: { type: 'tally', goal: 3, counts: win },
  ach_modifier_drafter: { type: 'tally', goal: 3, counts: f => (f.drafted?.length ?? 0) > 0 },
  ach_returning_pigeon: { type: 'stat', key: 'daysOn', goal: 7 },

  ach_flawless_feathers: { type: 'game', test: f => win(f) && f.piecesLost === 0 },
  ach_comeback_coo: { type: 'game', test: f => win(f) && f.maxDeficit >= 10 },
  ach_fowl_play: { type: 'game', test: f => f.enPassant > 0 },
  ach_knightmare: { type: 'game', test: f => f.promotions.includes('knight') },
  ach_pawn_parade: { type: 'game', test: f => f.promotions.length >= 3 },
  ach_quick_peck: { type: 'game', test: f => win(f) && f.ending === 'checkmate' && f.myMoves <= 15 },
  ach_last_bird: { type: 'game', test: f => win(f) && f.piecesLeft === 2 },
  // Never a friend challenge: two friends could farm it.
  ach_capture_streak: { type: 'game', test: f => !f.friendChallenge && !f.ranked && (f.bestStreak ?? 0) >= 15 },
  ach_big_finish: { type: 'game', test: f => !f.friendChallenge && !f.ranked && win(f) && f.calledPayoff === true },
  ach_stale_bread: { type: 'game', test: f => f.result === 'draw' && f.drawReason === 'stalemate' },

  // The first 100 cards only, so a new card never moves the goal for players who finished it.
  ach_full_deck: { type: 'collect', goal: FIRST_HUNDRED_IDS.size, items: f => f.modifiers.filter(id => FIRST_HUNDRED_IDS.has(id)) },
  ach_collector: { type: 'collect', goal: 25, items: f => (win(f) ? f.drafted ?? [] : []) },
  ach_big_spender: { type: 'game', test: f => (f.drafted?.length ?? 0) > 0 && f.draftCost === DRAFT_BUDGET },
  ach_bare_beak: { type: 'game', test: f => win(f) && f.drafted !== null && f.draftCost <= 0 },
  ach_leap_of_faith: { type: 'game', test: f => win(f) && f.usedRandom },
  ach_feeling_lucky: { type: 'tally', goal: 10, counts: f => f.usedRandom },
  ach_fog_walker: { type: 'game', test: f => win(f) && f.fog },
  ach_curse_breaker: { type: 'game', test: f => win(f) && f.cursed },

  ach_chick_chaser: { type: 'game', test: f => win(f) && f.bot === 'chick' },
  ach_pigeon_plucker: { type: 'game', test: f => win(f) && f.bot === 'pigeon' },
  ach_pecking_order: { type: 'streak', goal: 5, applies: f => f.bot === 'pigeon' },

  ach_first_contact: { type: 'tally', goal: 1, counts: always },
  ach_ranked_debut: { type: 'tally', goal: 5, counts: always },
  ach_ladder_climber: { type: 'stat', key: 'elo', goal: 1400 },
  ach_city_master: { type: 'stat', key: 'elo', goal: 1600 },
  ach_hot_streak: { type: 'streak', goal: 5, applies: always },

  ach_photo_finish: { type: 'game', test: f => win(f) && f.clockLeftMs !== null && f.clockLeftMs < 1000 },
  ach_bullet_proof: { type: 'tally', goal: 10, counts: f => win(f) && f.timeControl === 'bullet' },
  ach_flag_bearer: { type: 'game', test: f => win(f) && f.ending === 'timeout' },

  ach_flock_together: { type: 'stat', key: 'friends', goal: 3 },
  ach_challenge_accepted: { type: 'game', test: always },

  ach_first_level: { type: 'stat', key: 'masteryMaxLevel', goal: 2 },
  ach_first_master: { type: 'stat', key: 'masteryMaxLevel', goal: 5 },
  ach_ten_masters: { type: 'stat', key: 'masteryLevel5Count', goal: 10 },
  ach_grand_master: { type: 'stat', key: 'masteryLevel5Count', goal: 25 },
  ach_all_categories: { type: 'stat', key: 'masteryCategoriesAt3', goal: 5 },
  ach_first_trinket: { type: 'stat', key: 'trinketsSocketed', goal: 1 },
  ach_full_sockets: { type: 'game', test: f => win(f) && (f.maxTrinketsOnCard ?? 0) >= 2 },
  ach_tower_1: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.prodigy !== undefined },
  ach_margaret_respected: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.prodigy !== undefined && !f.prodigy.margaretTaken },
  ach_playing_along: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.ending === 'checkmate' && f.prodigy?.ruleActive === true },
  // Boss effects (Lava, Margaret's hop) remove pieces without a capture, so every piece must still be on the board.
  ach_not_a_scratch: { type: 'game', test: f => win(f) && f.story?.kind === 'boss' && f.piecesLost === 0 && f.piecesLeft >= 16 },
  ach_window_shopping: { type: 'game', test: f => f.story?.cleared === true && f.story.roosts === 0 },
  ach_composed: { type: 'game', test: f => f.story?.cleared === true && f.story.maxMadness === 0 },
  ach_empty_pockets: { type: 'game', test: f => f.story?.cleared === true && f.story.tower === 5 && f.story.trinketMatches === 0 },
  ach_utterly_cuckoo: { type: 'game', test: f => (f.story?.maxMadness ?? 0) >= 100 },
  ach_crumb_hoarder: { type: 'game', test: f => (f.story?.maxFeathers ?? 0) >= 100 },
  ach_first_run: { type: 'game', test: f => f.story?.runOver === true },
  ach_tower_2: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.archivist !== undefined },
  ach_rewritten: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.archivist !== undefined && f.archivist.footnotes === 0 },
  ach_tower_3: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.groundskeeper !== undefined },
  ach_light_footed: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.groundskeeper !== undefined && f.groundskeeper.trampled === 0 },
  ach_tower_4: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.diplomat !== undefined },
  ach_tower_5: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.flock !== undefined },
  ach_quorum: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.flock !== undefined && f.flock.blocsLeft === 3 },
  ach_gerald_votes: { type: 'game', test: f => f.matchMode === 'story' && f.flock !== undefined && f.flock.sitting >= 3 },
  ach_no_deal: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.diplomat !== undefined && f.diplomat.laid > 0 && f.diplomat.accepted === 0 },
  ach_mirror_match: { type: 'game', test: f => win(f) && f.matchMode === 'story' && f.npcId === 'npc:reflection' && (f.drafted ?? []).filter(id => !isCurseId(id)).length >= 5 },
  ach_hedge_fund: { type: 'game', test: f => win(f) && f.matchMode === 'story' && (f.groundskeeper?.hedges ?? 0) >= 6 },
  ach_defy_prophecy: { type: 'game', test: f => win(f) && f.matchMode === 'story' && (f.archivist?.refused ?? 0) >= 3 },
  ach_curse_master: { type: 'stat', key: 'masteryCurseAt5', goal: 1 },
  ach_base_instinct: { type: 'tally', goal: 10, counts: f => win(f) && (f.draftMastery ?? 0) >= 5 },

  ach_first_find: { type: 'stat', key: 'itemsFound', goal: 1 },
  ach_fifty_items: { type: 'stat', key: 'itemsCollected', goal: 50 },
  ach_hundred_items: { type: 'stat', key: 'itemsCollected', goal: 100 },
  ach_full_set: { type: 'stat', key: 'fullSets', goal: 1 },
  ach_all_boards: { type: 'stat', key: 'boardsCollected', goal: BOARD_COUNT },
  ach_mixed_set: { type: 'game', test: f => win(f) && (f.setsUsed ?? 1) >= 3 },
  ach_dress_up: { type: 'stat', key: 'avatarSlotsFilled', goal: 3 },
  ach_crayon_court: { type: 'game', test: f => win(f) && f.fullCrayon === true },
  ach_event_bird: { type: 'stat', key: 'eventItems', goal: 1 },
  ach_crumb_crown: { type: 'unlocks', category: 'modifier', goal: ACHIEVEMENTS.filter(def => def.category === 'modifier').length },

  ach_sky_king: { type: 'stat', key: 'elo', goal: 1800 },
  ach_century: { type: 'tally', goal: 100, counts: win },
  ach_magnus_slayer: { type: 'tally', goal: 10, counts: f => win(f) && f.bot === 'magnus' },
  ach_completionist: { type: 'unlocks', goal: 50 },

  ach_coach_graduate: { type: 'game', test: f => coachGraduationRewards(f).length > 0 },
  ach_honor_roll: { type: 'collect', goal: 2, items: f => (coachGraduationRewards(f).length > 0 && f.coachTrack ? [f.coachTrack] : []) },
  // A win with a possible second account never counts (farmGuard.ts); it does not reset either.
  ach_tag_team: { type: 'tally', goal: 5, counts: f => win(f) && f.twoVsOne === true && f.vetted !== false },
  ach_safe_hands: { type: 'game', test: f => win(f) && f.twoVsOne === true && f.piecesLost === 0 },
  ach_bench_warmer: { type: 'tally', goal: 50, counts: always },
  // A win that could be farmed is skipped: it neither adds to the streak nor ends it.
  ach_unstoppable: { type: 'streak', goal: 10, applies: f => f.vetted !== false },
  ach_bird_of_prey: { type: 'stat', key: 'elo', goal: 2000 },
  ach_birds_of_a_feather: { type: 'game', test: f => win(f) && f.pieceSets?.length === 1 && f.pieceSets[0] === 'pigeon' },
  // One set per win, the main one, so a single mixed game can't do it all.
  ach_costume_party: { type: 'collect', goal: 5, items: f => (win(f) && f.pieceSets?.length ? [f.pieceSets[0]] : []) },
  ach_pocket_lint: { type: 'stat', key: 'itemsFound', goal: 25 },
  ach_showroom: { type: 'stat', key: 'fullSets', goal: 3 },
  ach_regular_rotation: { type: 'stat', key: 'masteryLevel3Count', goal: 10 },
  ach_living_legend: { type: 'stat', key: 'masteryLevel5Count', goal: 50 },
  ach_brain_teaser: { type: 'stat', key: 'puzzlesSolved', goal: 1 },
  ach_puzzle_box: { type: 'stat', key: 'puzzlesSolved', goal: 4 },
  ach_film_study: { type: 'stat', key: 'replaysWatched', goal: 20 },
  ach_mythic_hoard: { type: 'stat', key: 'mythicsHeld', goal: MYTHIC_HOARD_GOAL },
  ach_hall_of_frames: { type: 'stat', key: 'framesHeld', goal: FRAME_ITEMS.length },
  ach_fully_feathered: { type: 'stat', key: 'pigeonPageHeld', goal: PIGEON_PAGE_ITEMS.length },

  ach_instant_replay: { type: 'stat', key: 'replaysWatched', goal: 5 },
  ach_dynamic_duo: { type: 'game', test: f => win(f) && f.twoVsOne === true },
  ach_second_wind: { type: 'game', test: f => f.partnerRevived === true },
};

/** Whether a game is one of the kinds `where` allows. No `where`: every game. */
export function gameCounts(facts: GameFacts, where: GameScope[] | undefined): boolean {
  if (!where?.length) return true;
  return where.some(scope => {
    switch (scope) {
      case 'ranked':
        return facts.opponent === 'online' && facts.ranked && !facts.upgraded;
      case 'strongBot':
        return !facts.upgraded && facts.opponent === 'bot' && facts.bot !== null && STRONG_BOTS.includes(facts.bot);
      case 'online':
        return facts.opponent === 'online';
      case 'challenge':
        return facts.opponent === 'online' && facts.friendChallenge;
      case 'story':
        return facts.matchMode === 'story';
      case 'quick':
        return facts.matchMode === 'quick';
    }
  });
}

/** The counter (or list) a card keeps: its own id, or the stat it reads. */
export function counterKey(id: string): string {
  const check = CHECKS[id];
  return check?.type === 'stat' ? check.key : id;
}

const ONLINE_ONLY: readonly GameScope[] = ['ranked', 'online', 'challenge'];
const byId = new Map<string, AchievementDefinition>(ACHIEVEMENTS.map(def => [def.id, def]));
const onlineOnly = (id: string) => {
  const where = byId.get(id)?.where;
  return Boolean(where?.length) && where!.every(scope => ONLINE_ONLY.includes(scope));
};
const idsOf = (type: Check['type']) => Object.entries(CHECKS).filter(([, check]) => check.type === type).map(([id]) => id);

/** Counter keys progress may hold: stats, tallies and streaks. */
export const COUNTER_KEYS: readonly string[] = [...STAT_KEYS, ...idsOf('tally'), ...idsOf('streak')];
/** List keys progress may hold: collections. */
export const SET_KEYS: readonly string[] = idsOf('collect');
/** Counters that can go back down. A merge never raises one the other side already has. */
export const STREAK_COUNTERS: readonly string[] = idsOf('streak');

/** Stats only the server may set for an account. */
const SERVER_STATS: readonly StatKey[] = [
  'elo',
  'friends',
  // Mastery and Collection: the server works them out from its own progression store.
  'masteryMaxLevel',
  'masteryLevel5Count',
  'masteryCategoriesAt3',
  'masteryCurseAt5',
  'trinketsSocketed',
  'itemsFound',
  'itemsCollected',
  'boardsCollected',
  'fullSets',
  'eventItems',
  'avatarSlotsFilled',
  'masteryLevel3Count',
  'mythicsHeld',
  'framesHeld',
  'pigeonPageHeld',
  'towersMadnessFloor',
];

/** Cards with Mythic rewards, and the Tower boss cards (they show the Story titles), that a browser's counters or unlock lists must not grant. */
const SERVER_ONLY_EXTRA: readonly string[] = ['ach_century', 'ach_magnus_slayer', 'ach_full_deck', 'ach_tower_1', 'ach_tower_2', 'ach_tower_3', 'ach_tower_4', 'ach_tower_5', 'ach_big_finish'];


/**
 * Achievements only the server may unlock for an account: online-only cards and
 * ones read from server stats. A browser's copy of these is never merged in.
 */
export const SERVER_ONLY_ACHIEVEMENTS: readonly string[] = Object.entries(CHECKS)
  .filter(
    ([id, check]) =>
      onlineOnly(id) || SERVER_ONLY_EXTRA.includes(id) || check.type === 'unlocks' || (check.type === 'stat' && SERVER_STATS.includes(check.key)),
  )
  .map(([id]) => id);

/** Counters only the server may set for an account. */
export const SERVER_ONLY_COUNTERS: readonly string[] = [
  ...SERVER_STATS,
  ...SERVER_ONLY_ACHIEVEMENTS.filter(id => CHECKS[id].type !== 'stat' && CHECKS[id].type !== 'unlocks'),
];

/** ELO milestones: the cards that read the ELO stat (1400, 1600, 1800, 2000). */
export const ELO_MILESTONES: readonly string[] = Object.entries(CHECKS)
  .filter(([, check]) => check.type === 'stat' && check.key === 'elo')
  .map(([id]) => id);

/**
 * Cards the Discord achievements feed may announce: mega-rare cards and ELO
 * milestones. Only server-checked ones, so a browser can never cause a post.
 */
export const FEED_ACHIEVEMENTS: readonly string[] = ACHIEVEMENTS.filter(
  def => (def.megaRare || ELO_MILESTONES.includes(def.id)) && SERVER_ONLY_ACHIEVEMENTS.includes(def.id) && !UNANNOUNCED_ACHIEVEMENTS.includes(def.id),
).map(def => def.id);
