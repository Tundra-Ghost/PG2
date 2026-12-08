import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { BUDGET } from '../draft/rules';
import { ALL_MODIFIERS } from '../modifiers/data';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import type { GameState } from '../engine/types';
import {
  ACHIEVEMENTS,
  CHECKS,
  DRAFT_BUDGET,
  LIVE_FEATURES,
  achievementGoal,
  applyGame,
  applyStats,
  countEvent,
  emptyProgress,
  gameFacts,
  mergeProgress,
  normalizeProgress,
  scopeLabel,
  visibleAchievements,
  SERVER_ONLY_ACHIEVEMENTS,
  FEED_ACHIEVEMENTS,
  type GameFacts,
} from './index';
import { rewardsFor } from '../collection/save';
import { COLLECTION, FRAME_ITEMS } from '../collection/catalog';

const NOW = '2026-11-29T12:00:00.000Z';

function facts(over: Partial<GameFacts> = {}): GameFacts {
  return {
    gameId: `g-${Math.random()}`,
    opponent: 'bot',
    matchMode: 'quick',
    ranked: false,
    bot: 'pigeon',
    friendChallenge: false,
    result: 'loss',
    ending: 'checkmate',
    drawReason: null,
    myMoves: 30,
    piecesLost: 4,
    maxDeficit: 0,
    enPassant: 0,
    promotions: [],
    piecesLeft: 10,
    modifiers: [],
    drafted: null,
    draftCost: 0,
    usedRandom: false,
    fog: false,
    cursed: false,
    timeControl: 'untimed',
    clockLeftMs: null,
    ...over,
  };
}

/** Plays every game in order and returns all ids unlocked. */
function play(games: Partial<GameFacts>[], start = emptyProgress()) {
  let progress = start;
  const unlocked: string[] = [];
  for (const game of games) {
    const update = applyGame(progress, facts(game), NOW);
    progress = update.progress;
    unlocked.push(...update.unlocked);
  }
  return { progress, unlocked };
}

describe('achievement data', () => {
  it('has 106 achievements with unique ids, each with a check', () => {
    expect(ACHIEVEMENTS).toHaveLength(106);
    expect(new Set(ACHIEVEMENTS.map(def => def.id)).size).toBe(106);
    for (const def of ACHIEVEMENTS) expect(CHECKS[def.id], def.id).toBeDefined();
    expect(Object.keys(CHECKS).sort()).toEqual(ACHIEVEMENTS.map(def => def.id).sort());
  });

  it('keeps the ids of the first 8 achievements', () => {
    const ids = ACHIEVEMENTS.map(def => def.id);
    for (const id of [
      'ach_first_flight', 'ach_first_win', 'ach_story_runner', 'ach_quick_draw',
      'ach_ten_games', 'ach_three_wins', 'ach_modifier_drafter', 'ach_returning_pigeon',
    ]) expect(ids).toContain(id);
  });

  it('keeps the draft budget copy in step with the draft rules', () => {
    expect(DRAFT_BUDGET).toBe(BUDGET);
  });

  it('hides coming-soon achievements until their feature ships', () => {
    const visible = visibleAchievements().map(def => def.id);
    // Replays (#274) and 2v1 (#256) shipped.
    expect(LIVE_FEATURES.replays).toBe(true);
    expect(LIVE_FEATURES.twoVsOne).toBe(true);
    expect(visible).toContain('ach_instant_replay');
    expect(visible).toContain('ach_dynamic_duo');
    // Events have not shipped: 1 card waits. The Crayon set has (Fridge Worthy).
    expect(LIVE_FEATURES.crayonSet).toBe(true);
    expect(visible).toContain('ach_crayon_court');
    expect(visible).toHaveLength(105);
    LIVE_FEATURES.twoVsOne = false;
    try {
      expect(visibleAchievements().map(def => def.id)).not.toContain('ach_dynamic_duo');
    } finally {
      LIVE_FEATURES.twoVsOne = true;
    }
  });

  it('writes text without em dashes', () => {
    for (const def of ACHIEVEMENTS) expect(`${def.name} ${def.description}`).not.toMatch(/—/);
  });
});

describe('Story run achievements', () => {
  const run = (over: Partial<NonNullable<GameFacts['story']>> = {}): NonNullable<GameFacts['story']> => ({
    tower: 1, kind: 'match', runOver: false, cleared: false, roosts: 1, maxMadness: 10, maxFeathers: 40, trinketMatches: 0, ...over,
  });
  const story = (over: Partial<GameFacts> = {}): Partial<GameFacts> => ({ matchMode: 'story', bot: 'chick', result: 'win', ...over });
  const cleared = (over: Partial<NonNullable<GameFacts['story']>> = {}) => run({ kind: 'boss', runOver: true, cleared: true, ...over });
  const wren = (over: Partial<NonNullable<GameFacts['prodigy']>> = {}) => ({ margaretTaken: true, ruleActive: false, ...over });

  it('Bird-Approved, Professional Courtesy and Playing Along read Wren\'s fight', () => {
    expect(play([story({ prodigy: wren() })]).unlocked).toContain('ach_tower_1');
    expect(play([story({ prodigy: wren(), result: 'loss' })]).unlocked).not.toContain('ach_tower_1');
    expect(play([story()]).unlocked).not.toContain('ach_tower_1');
    expect(play([story({ prodigy: wren() })]).unlocked).not.toContain('ach_margaret_respected');
    expect(play([story({ prodigy: wren({ margaretTaken: false }) })]).unlocked).toContain('ach_margaret_respected');
    expect(play([story({ prodigy: wren({ ruleActive: true }) })]).unlocked).toContain('ach_playing_along');
    expect(play([story({ prodigy: wren({ ruleActive: true }), ending: 'resigned' })]).unlocked).not.toContain('ach_playing_along');
    // Not Story: a Prodigy state in a quick game counts for nothing.
    const quick = play([story({ prodigy: wren({ margaretTaken: false, ruleActive: true }), matchMode: 'quick' })]).unlocked;
    for (const id of ['ach_tower_1', 'ach_margaret_respected', 'ach_playing_along']) expect(quick).not.toContain(id);
  });

  it('Not a Scratch needs a boss win with no piece lost', () => {
    expect(play([story({ story: run({ kind: 'boss' }), piecesLost: 0, piecesLeft: 16 })]).unlocked).toContain('ach_not_a_scratch');
    // Lava or Margaret took a piece without a capture.
    expect(play([story({ story: run({ kind: 'boss' }), piecesLost: 0, piecesLeft: 15 })]).unlocked).not.toContain('ach_not_a_scratch');
    expect(play([story({ story: run({ kind: 'boss' }), piecesLost: 1 })]).unlocked).not.toContain('ach_not_a_scratch');
    expect(play([story({ story: run({ kind: 'tough' }), piecesLost: 0, piecesLeft: 16 })]).unlocked).not.toContain('ach_not_a_scratch');
  });

  it('Window Shopping, Perfectly Composed and Empty Pockets need a clear', () => {
    expect(play([story({ story: cleared({ roosts: 0 }) })]).unlocked).toContain('ach_window_shopping');
    expect(play([story({ story: cleared({ roosts: 1 }) })]).unlocked).not.toContain('ach_window_shopping');
    expect(play([story({ story: run({ roosts: 0, runOver: true }), result: 'loss' })]).unlocked).not.toContain('ach_window_shopping');
    expect(play([story({ story: cleared({ maxMadness: 0 }) })]).unlocked).toContain('ach_composed');
    expect(play([story({ story: cleared({ maxMadness: 10 }) })]).unlocked).not.toContain('ach_composed');
    expect(play([story({ story: cleared({ tower: 5 }) })]).unlocked).toContain('ach_empty_pockets');
    expect(play([story({ story: cleared({ tower: 4 }) })]).unlocked).not.toContain('ach_empty_pockets');
    expect(play([story({ story: cleared({ tower: 5, trinketMatches: 1 }) })]).unlocked).not.toContain('ach_empty_pockets');
  });

  it('Utterly Cuckoo, Crumb Hoarder and The Long Way Up count win or lose', () => {
    const lost = play([story({ result: 'loss', story: run({ maxMadness: 100, maxFeathers: 100, runOver: true }) })]).unlocked;
    expect(lost).toEqual(expect.arrayContaining(['ach_utterly_cuckoo', 'ach_crumb_hoarder', 'ach_first_run']));
    const short = play([story({ story: run({ maxMadness: 90, maxFeathers: 99 }) })]).unlocked;
    for (const id of ['ach_utterly_cuckoo', 'ach_crumb_hoarder', 'ach_first_run']) expect(short).not.toContain(id);
  });

  it('none of them is server-only, so a checked run and a local run unlock them alike', async () => {
    const { SERVER_ONLY_ACHIEVEMENTS } = await import('./rules');
    // Except the Tower boss cards: they show the Story titles, so a browser's unlock never merges into an account.
    for (const tower of [1, 2, 3, 4, 5]) expect(SERVER_ONLY_ACHIEVEMENTS).toContain(`ach_tower_${tower}`);
    for (const id of ['ach_margaret_respected', 'ach_playing_along', 'ach_not_a_scratch', 'ach_window_shopping', 'ach_composed', 'ach_empty_pockets', 'ach_utterly_cuckoo', 'ach_crumb_hoarder', 'ach_first_run']) {
      expect(SERVER_ONLY_ACHIEVEMENTS).not.toContain(id);
      expect(ACHIEVEMENTS.find(def => def.id === id)?.where).toEqual(['story']);
    }
  });
});

describe('applyGame', () => {
  it('unlocks the starter achievements from counts', () => {
    const { unlocked, progress } = play([{ result: 'win' }, { result: 'win' }, { result: 'win', matchMode: 'story' }]);
    expect(unlocked).toEqual(expect.arrayContaining(['ach_first_flight', 'ach_first_win', 'ach_three_wins', 'ach_pigeon_plucker']));
    expect(progress.counters.ach_ten_games).toBe(3);
    expect(progress.counters.ach_story_runner).toBe(1);
    expect(achievementGoal('ach_ten_games', progress)).toEqual({ current: 3, goal: 10 });
  });

  it('counts only Story matches for Tower Walker, not quick bot games (#298)', () => {
    const quick = play(Array.from({ length: 5 }, () => ({ opponent: 'bot' as const, matchMode: 'quick' as const })));
    expect(quick.progress.counters.ach_story_runner ?? 0).toBe(0);
    expect(quick.unlocked).not.toContain('ach_story_runner');
    expect(quick.unlocked).toContain('ach_quick_draw');
    const story = play(Array.from({ length: 5 }, () => ({ opponent: 'bot' as const, matchMode: 'story' as const })));
    expect(story.unlocked).toContain('ach_story_runner');
  });

  it('counts a game only once', () => {
    const game = facts({ gameId: 'same', result: 'win' });
    const once = applyGame(emptyProgress(), game, NOW).progress;
    const twice = applyGame(once, game, NOW);
    expect(twice.unlocked).toEqual([]);
    expect(twice.progress.counters.ach_three_wins).toBe(1);
  });

  it('judges one-game skill achievements', () => {
    const cases: [string, Partial<GameFacts>][] = [
      ['ach_flawless_feathers', { result: 'win', piecesLost: 0 }],
      ['ach_comeback_coo', { result: 'win', maxDeficit: 10 }],
      ['ach_fowl_play', { enPassant: 1 }],
      ['ach_knightmare', { promotions: ['knight'] }],
      ['ach_pawn_parade', { promotions: ['queen', 'queen', 'rook'] }],
      ['ach_quick_peck', { result: 'win', ending: 'checkmate', myMoves: 15 }],
      ['ach_last_bird', { result: 'win', piecesLeft: 2 }],
      ['ach_stale_bread', { result: 'draw', ending: 'draw', drawReason: 'stalemate' }],
      ['ach_big_spender', { drafted: ['a'], draftCost: DRAFT_BUDGET }],
      ['ach_bare_beak', { result: 'win', drafted: [], draftCost: 0 }],
      ['ach_leap_of_faith', { result: 'win', usedRandom: true }],
      ['ach_fog_walker', { result: 'win', fog: true }],
      ['ach_curse_breaker', { result: 'win', cursed: true }],
      ['ach_chick_chaser', { result: 'win', bot: 'chick' }],
      ['ach_photo_finish', { result: 'win', clockLeftMs: 900 }],
      ['ach_flag_bearer', { result: 'win', ending: 'timeout' }],
      ['ach_challenge_accepted', { opponent: 'online', matchMode: 'online', bot: null, friendChallenge: true }],
    ];
    for (const [id, game] of cases) expect(play([game]).unlocked, id).toContain(id);
  });

  it('does not unlock skill achievements a game missed', () => {
    const { unlocked } = play([
      { result: 'loss', piecesLost: 0 },
      { result: 'win', ending: 'checkmate', myMoves: 16, piecesLost: 1 },
      { result: 'win', bot: null, opponent: 'local', drafted: null, piecesLost: 2 },
      { result: 'win', clockLeftMs: 1000, piecesLost: 3 },
    ]);
    for (const id of ['ach_flawless_feathers', 'ach_quick_peck', 'ach_bare_beak', 'ach_photo_finish']) expect(unlocked).not.toContain(id);
  });

  it('needs 5 wins in a row against Pigeon, and a loss resets the run', () => {
    const pigeonWin = { bot: 'pigeon', result: 'win' as const };
    const broken = play([pigeonWin, pigeonWin, pigeonWin, pigeonWin, { bot: 'pigeon', result: 'loss' }, pigeonWin]);
    expect(broken.unlocked).not.toContain('ach_pecking_order');
    expect(broken.progress.counters.ach_pecking_order).toBe(1);
    // Games against other bots do not break the run.
    const run = play([pigeonWin, pigeonWin, { bot: 'chick', result: 'loss' }, pigeonWin, pigeonWin, pigeonWin]);
    expect(run.unlocked).toContain('ach_pecking_order');
  });

  it('collects modifiers played and won with', () => {
    const ids = ALL_MODIFIERS.slice(0, 25).map(card => card.id);
    const { progress, unlocked } = play(ids.map(id => ({ result: 'win' as const, drafted: [id], modifiers: [id] })));
    expect(unlocked).toContain('ach_collector');
    expect(achievementGoal('ach_full_deck', progress)).toEqual({ current: 25, goal: 100 });
  });

  it('keeps Full Deck at the first 100 cards: a card added later never counts or moves the goal', () => {
    const { progress } = play([{ result: 'win' as const, drafted: ['MOD-E021'], modifiers: ['MOD-E021'] }]);
    expect(achievementGoal('ach_full_deck', progress)).toEqual({ current: 0, goal: 100 });
  });

  it('counts ranked games and streaks only online', () => {
    const ranked = { opponent: 'online' as const, matchMode: 'online' as const, ranked: true, bot: null };
    const { unlocked } = play([1, 2, 3, 4, 5].map(() => ({ ...ranked, result: 'win' as const })));
    expect(unlocked).toEqual(expect.arrayContaining(['ach_first_contact', 'ach_ranked_debut', 'ach_hot_streak']));
    expect(play([{ ranked: true, result: 'win' }]).unlocked).not.toContain('ach_first_contact');
  });

  it('counts skill cards only in ranked games or against Pigeon and up (anti-farming)', () => {
    const flawless = { result: 'win' as const, piecesLost: 0 };
    expect(play([{ ...flawless, bot: 'chick' }]).unlocked).not.toContain('ach_flawless_feathers');
    expect(play([{ ...flawless, bot: 'egg' }]).unlocked).not.toContain('ach_flawless_feathers');
    // Beating Egg is not beating Chick.
    expect(play([{ result: 'win', bot: 'egg' }]).unlocked).not.toContain('ach_chick_chaser');
    expect(play([{ ...flawless, bot: null, opponent: 'local' }]).unlocked).not.toContain('ach_flawless_feathers');
    expect(play([{ ...flawless, bot: null, opponent: 'online', ranked: false }]).unlocked).not.toContain('ach_flawless_feathers');
    expect(play([{ ...flawless, bot: 'magnus' }]).unlocked).toContain('ach_flawless_feathers');
    expect(play([{ ...flawless, bot: null, opponent: 'online', matchMode: 'online', ranked: true }]).unlocked).toContain('ach_flawless_feathers');
    // A tally only grows in games that count.
    const bullet = play([{ result: 'win', bot: 'chick', timeControl: 'bullet' }]).progress;
    expect(bullet.counters.ach_bullet_proof).toBeUndefined();
  });

  it('labels which games count', () => {
    const byId = (id: string) => ACHIEVEMENTS.find(def => def.id === id)!;
    expect(scopeLabel(byId('ach_flawless_feathers'))).toBe('Ranked or Pigeon+');
    expect(scopeLabel(byId('ach_first_win'))).toBeNull();
    // Players never see the word "Quick"; bot games is what the menu shows (#317).
    expect(scopeLabel(byId('ach_quick_draw'))).toBe('Bot games');
  });

  it('never unlocks coming-soon achievements early', () => {
    LIVE_FEATURES.twoVsOne = false;
    try {
      expect(play([{ result: 'win', twoVsOne: true, partnerRevived: true }]).unlocked).not.toContain('ach_dynamic_duo');
    } finally {
      LIVE_FEATURES.twoVsOne = true;
    }
  });

  it('unlocks the 2v1 achievements once 2v1 is live', () => {
    const unlocked = play([{ result: 'win', twoVsOne: true, partnerRevived: true }]).unlocked;
    expect(unlocked).toContain('ach_dynamic_duo');
    expect(unlocked).toContain('ach_second_wind');
  });
});

describe('stats and events', () => {
  it('unlocks ELO, friends and days stats, which never go down', () => {
    const up = applyStats(emptyProgress(), { elo: 1450, friends: 3, daysOn: 7 }, NOW);
    expect(up.unlocked).toEqual(['ach_returning_pigeon', 'ach_ladder_climber', 'ach_flock_together']);
    const down = applyStats(up.progress, { elo: 1300 }, NOW);
    expect(down.progress.counters.elo).toBe(1450);
  });

  it('counts replays watched for the replay viewer', () => {
    let progress = emptyProgress();
    for (let i = 0; i < 5; i += 1) progress = countEvent(progress, 'replaysWatched', NOW).progress;
    expect(progress.counters.replaysWatched).toBe(5);
    // Replays shipped (#274): five watched unlocks Instant Replay.
    expect(progress.unlocked.ach_instant_replay).toBeDefined();
  });
});

describe('mergeProgress', () => {
  it('joins a guest into an account, keeping the earliest unlock and the higher counts', () => {
    const account = { ...emptyProgress(), unlocked: { ach_first_flight: '2026-05-01' }, counters: { ach_ten_games: 4, ach_three_wins: 1 }, sets: { ach_collector: ['a'], ach_full_deck: ['a'] } };
    const guest = { ...emptyProgress(), unlocked: { ach_first_flight: '2026-04-01', ach_knightmare: '2026-04-02' }, counters: { ach_ten_games: 2, ach_three_wins: 3 }, sets: { ach_collector: ['b'], ach_full_deck: ['b'] } };
    const { progress, unlocked } = mergeProgress(account, guest, { trusted: false }, NOW);
    expect(progress.unlocked.ach_first_flight).toBe('2026-04-01');
    expect(progress.counters).toMatchObject({ ach_ten_games: 4, ach_three_wins: 3 });
    expect(progress.sets.ach_collector.sort()).toEqual(['a', 'b']);
    // Full Deck (a Mythic frame) is server-only: a browser's list adds nothing.
    expect(progress.sets.ach_full_deck).toEqual(['a']);
    expect(unlocked).toEqual(['ach_three_wins', 'ach_knightmare']);
  });

  it("drops a browser's Tower boss unlocks: they show the Story titles, so only checked runs give them", () => {
    const browser = { ...emptyProgress(), unlocked: { ach_tower_1: '2026-04-01', ach_tower_5: '2026-04-01' } };
    const { progress } = mergeProgress(emptyProgress(), browser, { trusted: false }, NOW);
    expect(progress.unlocked).toEqual({});
  });

  it("keeps the base side's streak, so an old copy can't undo a loss", () => {
    const server = { ...emptyProgress(), counters: { ach_pecking_order: 0 } };
    const stale = { ...emptyProgress(), counters: { ach_pecking_order: 4 } };
    expect(mergeProgress(server, stale, {}, NOW).progress.counters.ach_pecking_order).toBe(0);
    expect(mergeProgress(emptyProgress(), stale, {}, NOW).progress.counters.ach_pecking_order).toBe(4);
  });

  it('ignores server-only counters and unlocks from a browser', () => {
    const guest = { ...emptyProgress(), unlocked: { ach_city_master: NOW, ach_hot_streak: NOW }, counters: { elo: 2000, ach_first_contact: 9 }, recentGames: ['room:ABCDE:x', 'g1'] };
    const { progress } = mergeProgress(emptyProgress(), guest, { trusted: false }, NOW);
    expect(progress.unlocked).toEqual({});
    expect(progress.counters).toEqual({});
    expect(progress.recentGames).toEqual(['g1']);
  });

  it('normalizes junk', () => {
    expect(normalizeProgress('nope')).toEqual(emptyProgress());
    const cleaned = normalizeProgress({
      unlocked: { ach_first_win: NOW, fake: NOW },
      counters: { ach_ten_games: -1, ach_three_wins: 2.7, junk: 5 },
      sets: { ach_full_deck: ['a', 'a', 3, 'x'.repeat(41)], junk: ['a'] },
    });
    expect(cleaned.unlocked).toEqual({ ach_first_win: NOW });
    expect(cleaned.counters).toEqual({ ach_three_wins: 2 });
    expect(cleaned.sets).toEqual({ ach_full_deck: ['a'] });
  });
});

describe('gameFacts', () => {
  function finished(state: GameState): GameState {
    return { ...state, status: 'checkmate', turn: 'black' };
  }

  it('reads captures, en passant, promotions and material from the moves', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('knight', 'white', 'a8'), makePiece('king', 'black', 'e8')]);
    const queen = makePiece('queen', 'white', 'd1');
    const pawn = makePiece('pawn', 'black', 'd5');
    state.moveHistory = [
      { move: move('d8', 'd1', 'black'), pieceMoved: makePiece('queen', 'black', 'd1'), pieceCaptured: queen, notation: 'Qxd1' },
      { move: move('e5', 'd6', 'white', { isEnPassant: true }), pieceMoved: makePiece('pawn', 'white', 'd6'), pieceCaptured: pawn, notation: 'exd6' },
      { move: move('h2', 'h1', 'black'), pieceMoved: makePiece('pawn', 'black', 'h1'), notation: 'h1' },
      { move: move('a7', 'a8', 'white', { promotion: 'knight' }), pieceMoved: makePiece('knight', 'white', 'a8'), notation: 'a8=N' },
    ];
    const result = gameFacts(finished(state), 'white', { opponent: 'bot', matchMode: 'story', bot: 'pigeon' })!;
    expect(result).toMatchObject({
      result: 'win',
      myMoves: 2,
      piecesLost: 1,
      enPassant: 1,
      promotions: ['knight'],
      maxDeficit: 9,
      piecesLeft: 2,
      bot: 'pigeon',
    });
    const black = gameFacts(finished(state), 'black', { opponent: 'online', matchMode: 'online' })!;
    expect(black.result).toBe('loss');
  });

  it('reads Wren\'s fight: Margaret captured, and a Pretend Rule in play', () => {
    const margaret = makePiece('pigeon', 'black', 'g8');
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), margaret]);
    state.modifierState = { 'BOSS-prodigy': { margaretId: margaret.id, active: { rule: 'lava' } } };
    expect(gameFacts(finished(state), 'white', { opponent: 'bot', matchMode: 'story' })!.prodigy).toEqual({ margaretTaken: false, ruleActive: true });
    state.pieces.delete('g8');
    state.modifierState = { 'BOSS-prodigy': { margaretId: margaret.id, active: null } };
    expect(gameFacts(finished(state), 'white', { opponent: 'bot', matchMode: 'story' })!.prodigy).toEqual({ margaretTaken: true, ruleActive: false });
    // Not Wren's fight: no Prodigy facts.
    expect(gameFacts(finished(makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8')])), 'white', { opponent: 'bot', matchMode: 'story' })!.prodigy).toBeUndefined();
    // No Margaret in the fight: Professional Courtesy cannot count.
    state.modifierState = { 'BOSS-prodigy': { margaretId: null, active: null } };
    expect(gameFacts(finished(state), 'white', { opponent: 'bot', matchMode: 'story' })!.prodigy?.margaretTaken).toBe(true);
  });

  it('reads how each drafted card was used, for Mastery', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8')]);
    state.moveHistory = [
      { move: move('a1', 'a3', 'white', { ability: 'MOD-C009' }), pieceMoved: makePiece('rook', 'white', 'a3'), pieceCaptured: makePiece('pawn', 'black', 'a3'), notation: 'yeet' },
      { move: move('e8', 'e7', 'black'), pieceMoved: makePiece('king', 'black', 'e7'), notation: 'Ke7' },
      { move: move('a3', 'a4', 'white', { ability: 'MOD-C009' }), pieceMoved: makePiece('rook', 'white', 'a4'), notation: 'yeet' },
    ];
    state.eventHistory = [{ id: 'e1', ply: 1, type: 'modifier', modifierId: 'MOD-A002', title: 'Lava', message: 'Hot' }];
    const result = gameFacts(finished(state), 'white', { opponent: 'bot', matchMode: 'quick', drafted: ['MOD-C009', 'MOD-A002'] })!;
    expect(result.theirMoves).toBe(1);
    expect(result.cardUse).toEqual({
      'MOD-C009': { events: 0, abilityUses: 2, abilityCaptures: 1 },
      'MOD-A002': { events: 1, abilityUses: 0, abilityCaptures: 0 },
    });
  });

  it('is null while the game is going', () => {
    expect(gameFacts(chessEngine.getInitialState(), 'white', { opponent: 'local', matchMode: 'quick' })).toBeNull();
  });

  it('reads the clock, draft cost, fog and curses', () => {
    const fog = ALL_MODIFIERS.find(card => card.category === 'D' && card.curseLevel === 0)!;
    const curse = ALL_MODIFIERS.find(card => card.curseLevel > 0)!;
    const state = finished(makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8')]));
    state.activeModifiers = [
      { id: fog.id, name: fog.name, activeFor: 'both' },
      { id: curse.id, name: curse.name, activeFor: 'white', sourceColor: 'white' },
    ];
    const clock = { control: 'bullet' as const, remaining: { white: 800, black: 3000 }, running: null, since: null, started: true };
    const white = gameFacts(state, 'white', { opponent: 'bot', matchMode: 'story', drafted: [curse.id], clock })!;
    expect(white).toMatchObject({ fog: true, cursed: true, draftCost: curse.cost, clockLeftMs: 800, timeControl: 'bullet' });
    expect(gameFacts(state, 'black', { opponent: 'bot', matchMode: 'story' })!.cursed).toBe(false);
  });
});

describe('capture streak achievements', () => {
  const base: GameFacts = {
    gameId: 'g', opponent: 'online', matchMode: 'quick', ranked: false, bot: null, friendChallenge: false,
    result: 'win', ending: 'resigned', drawReason: null, myMoves: 40, piecesLost: 0, maxDeficit: 0, enPassant: 0,
    promotions: [], piecesLeft: 16, modifiers: [], drafted: null, draftCost: 0, usedRandom: false, fog: false,
    cursed: false, timeControl: 'untimed', clockLeftMs: null,
  };
  const unlocks = (facts: GameFacts) => applyGame(emptyProgress(), facts, '2026-12-04T00:00:00Z').unlocked;

  it('Fifteen In A Row: a best streak of 15, never in a friend challenge', () => {
    expect(unlocks({ ...base, bestStreak: 14 })).not.toContain('ach_capture_streak');
    expect(unlocks({ ...base, bestStreak: 15 })).toContain('ach_capture_streak');
    expect(unlocks({ ...base, bestStreak: 15, friendChallenge: true })).not.toContain('ach_capture_streak');
    expect(unlocks({ ...base, bestStreak: 15, ranked: true })).not.toContain('ach_capture_streak');
    // A Pigeon+ bot game counts; Chick does not.
    expect(unlocks({ ...base, opponent: 'bot', bot: 'pigeon', bestStreak: 15 })).toContain('ach_capture_streak');
    expect(unlocks({ ...base, opponent: 'bot', bot: 'chick', bestStreak: 15 })).not.toContain('ach_capture_streak');
  });

  it('Big Finish: a win by the payoff, server-checked, secret, mega-rare, and kept out of the Discord feed until announced', () => {
    expect(unlocks({ ...base, calledPayoff: true })).toContain('ach_big_finish');
    expect(unlocks({ ...base, calledPayoff: true, friendChallenge: true })).not.toContain('ach_big_finish');
    expect(unlocks({ ...base, calledPayoff: true, ranked: true })).not.toContain('ach_big_finish');
    // Its frame does not join Hall of Frames before launch.
    expect(FRAME_ITEMS).not.toContain('frame:breadcrumb_bloom');
    expect(unlocks({ ...base, opponent: 'bot', bot: 'magnus', calledPayoff: true })).not.toContain('ach_big_finish');
    expect(SERVER_ONLY_ACHIEVEMENTS).toContain('ach_big_finish');
    expect(FEED_ACHIEVEMENTS).not.toContain('ach_big_finish');
    const def = ACHIEVEMENTS.find(d => d.id === 'ach_big_finish')!;
    expect(def).toMatchObject({ secret: true, megaRare: true, rare: true });
    expect(rewardsFor({ ach_big_finish: 'x' }).sort()).toEqual(['frame:breadcrumb_bloom', 'title:big_finish']);
  });

  it('never uses the secret words in any achievement or reward text', () => {
    const secret = /\b(nukes?|tactical|kill ?streaks?)\b/i;
    expect(ACHIEVEMENTS.filter(d => secret.test(`${d.name} ${d.description}`)).map(d => d.id)).toEqual([]);
    expect(COLLECTION.filter(item => secret.test(`${item.name} ${item.flavour} ${item.source.hint ?? ''}`)).map(item => item.id)).toEqual([]);
  });
});

describe('Unstoppable and Tag Team skip wins a second account could farm (vetted: false)', () => {
  const ranked = (result: GameFacts['result'], vetted?: boolean) => ({ opponent: 'online' as const, matchMode: 'online' as const, ranked: true, bot: null, result, ...(vetted !== undefined ? { vetted } : {}) });

  it('an unvetted ranked win neither adds to the Unstoppable streak nor ends it', () => {
    const { progress } = play([ranked('win', true), ranked('win', true), ranked('win', false), ranked('win', true)]);
    expect(progress.counters.ach_unstoppable).toBe(3);
    const nine = Array.from({ length: 9 }, () => ranked('win', true));
    expect(play([...nine, ranked('win', false)]).unlocked).not.toContain('ach_unstoppable');
    expect(play([...nine, ranked('win', false), ranked('win', true)]).unlocked).toContain('ach_unstoppable');
    // A loss still ends it.
    expect(play([ranked('win', true), ranked('loss', true)]).progress.counters.ach_unstoppable).toBe(0);
  });

  it('an unvetted 2v1 win does not count for Tag Team', () => {
    const team = (vetted: boolean) => ({ opponent: 'online' as const, matchMode: 'online' as const, bot: null, result: 'win' as const, twoVsOne: true, vetted });
    const { progress } = play([team(true), team(false), team(true)]);
    expect(progress.counters.ach_tag_team).toBe(2);
  });
});
