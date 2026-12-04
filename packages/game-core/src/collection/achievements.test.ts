import { describe, expect, it } from 'vitest';
import { applyGame, applyStats, achievementGoal, emptyProgress, mergeProgress } from '../achievements/progress';
import { ACHIEVEMENTS } from '../achievements/data';
import type { GameFacts } from '../achievements/facts';
import { COLLECTION, DEFAULT_ITEM_IDS, FRAME_ITEMS, PIGEON_PAGE_ITEMS, obtainableNow } from './catalog';
import { MASTERY_LEVELS } from './mastery';
import { emptyProgression } from './save';
import { progressionStats } from './stats';

const starter = Object.fromEntries(DEFAULT_ITEM_IDS.map(id => [id, '']));
const card = (xp: number) => ({ xp, day: '', dayXp: 0 });

function facts(over: Partial<GameFacts> = {}): GameFacts {
  return {
    gameId: 'g1', opponent: 'online', matchMode: 'online', ranked: true, bot: null, friendChallenge: false,
    result: 'win', ending: 'checkmate', drawReason: null, myMoves: 30, piecesLost: 0, maxDeficit: 0, enPassant: 0,
    promotions: [], piecesLeft: 16, modifiers: [], drafted: [], draftCost: 0, usedRandom: false, fog: false,
    cursed: false, timeControl: 'untimed', clockLeftMs: null, ...over,
  };
}

describe('Mastery and Collection stats', () => {
  it('reads levels, categories, curses, sockets and items', () => {
    const save = {
      ...emptyProgression(),
      mastery: { ...emptyProgression().mastery, cards: { 'MOD-A002': card(MASTERY_LEVELS[4]), 'MOD-B001': card(MASTERY_LEVELS[4]), 'MOD-C009': card(MASTERY_LEVELS[2]) } },
      sockets: { 'MOD-C009': ['trinket:warm_up', null] },
    };
    const stats = progressionStats(save, { ...starter, 'board:playroom': 'x' });
    expect(stats).toMatchObject({
      masteryMaxLevel: 5,
      masteryLevel5Count: 2,
      masteryCategoriesAt3: 3,
      masteryCurseAt5: 1,
      trinketsSocketed: 1,
      itemsFound: 1,
      itemsCollected: DEFAULT_ITEM_IDS.length + 1,
      boardsCollected: 5,
      fullSets: 0,
    });
    expect(progressionStats(save, { ...starter, 'pieces:crayon': 'x' }).fullSets).toBe(1);
  });

  it('unlocks Mastery and Collection achievements from the stats', () => {
    const update = applyStats(emptyProgress(), { masteryMaxLevel: 5, trinketsSocketed: 1, itemsFound: 1 }, 'now');
    expect(update.unlocked).toEqual(expect.arrayContaining(['ach_first_level', 'ach_first_master', 'ach_first_trinket', 'ach_first_find']));
    expect(update.unlocked).not.toContain('ach_ten_masters');
  });

  it('a browser cannot send Mastery stats into an account', () => {
    const browser = applyStats(emptyProgress(), { masteryMaxLevel: 5 }, 'now').progress;
    const merged = mergeProgress(emptyProgress(), browser, { trusted: false }, 'now').progress;
    expect(merged.unlocked.ach_first_master).toBeUndefined();
    expect(merged.counters.masteryMaxLevel).toBeUndefined();
  });

  it('Floor Plan unlocks once every board but the reward boards is owned', () => {
    const boards = COLLECTION.filter(item => item.kind === 'board' && item.source.type !== 'achievement').map(item => item.id);
    expect(achievementGoal('ach_all_boards', emptyProgress())).toEqual({ current: 0, goal: boards.length });
    const owned = { ...starter, ...Object.fromEntries(boards.map(id => [id, 'x'])) };
    const stats = progressionStats(emptyProgression(), owned);
    expect(applyStats(emptyProgress(), stats, 'now').unlocked).toContain('ach_all_boards');
  });

  it('a browser cannot send Collection stats or Mythic tallies into an account', () => {
    const browser = { ...emptyProgress(), counters: { itemsCollected: 100, ach_century: 100 }, unlocked: { ach_century: 'x', ach_completionist: 'x' } };
    const merged = mergeProgress(emptyProgress(), browser, { trusted: false }, 'now').progress;
    expect(merged.counters).toEqual({});
    expect(merged.unlocked).toEqual({});
  });

  it('uber-rare goals: Mythic Hoard, Hall of Frames and Fully Feathered unlock from what is held', () => {
    const mythics = COLLECTION.filter(item => item.rarity === 'mythic' && item.id !== 'pieces:phosphor').slice(0, 10);
    const frames = COLLECTION.filter(item => item.kind === 'frame');
    const pigeon = PIGEON_PAGE_ITEMS;
    const owned = Object.fromEntries([...mythics.map(i => i.id), ...frames.map(i => i.id), ...pigeon].map(id => [id, 'x']));
    const stats = progressionStats(emptyProgression(), owned);
    const unlocked = applyStats(emptyProgress(), stats, 'now').progress.unlocked;
    expect(unlocked.ach_mythic_hoard).toBeDefined();
    expect(unlocked.ach_hall_of_frames).toBeDefined();
    expect(unlocked.ach_fully_feathered).toBeDefined();
    // One frame short, and the page without the Halo's own slot still counts the rest.
    const short = { ...owned };
    delete short[frames[0].id];
    expect(applyStats(emptyProgress(), progressionStats(emptyProgression(), short), 'now').progress.unlocked.ach_hall_of_frames).toBeUndefined();
    expect(pigeon).not.toContain('avatar:halo');
    // Every item these goals count can be got today (Seasonal Migrant's hat is still coming soon).
    expect(pigeon).not.toContain('avatar:winter_beanie');
    for (const id of [...pigeon, ...FRAME_ITEMS]) expect(obtainableNow(COLLECTION.find(item => item.id === id)!), id).toBe(true);
    expect(pigeon).not.toContain('avatar:park_whistle');
    // These come only from the server for an account.
    const browser = { ...emptyProgress(), counters: { mythicsHeld: 99, framesHeld: 99, pigeonPageHeld: 99 }, unlocked: { ach_mythic_hoard: 'x' } };
    const merged = mergeProgress(emptyProgress(), browser, { trusted: false }, 'now').progress;
    expect(merged.counters).toEqual({});
    expect(merged.unlocked).toEqual({});
  });

  it('Tower 2 achievements: On Schedule, Rewritten, Not Today', () => {
    const won = (archivist: GameFacts['archivist'], over: Partial<GameFacts> = {}) =>
      applyGame(emptyProgress(), facts({ opponent: 'bot', matchMode: 'story', ranked: false, archivist, ...over }), 'now').unlocked;
    expect(won({ broken: 1, footnotes: 2, refused: 0 })).toContain('ach_tower_2');
    expect(won({ broken: 1, footnotes: 2, refused: 0 })).not.toContain('ach_rewritten');
    expect(won({ broken: 3, footnotes: 0, refused: 3 })).toEqual(expect.arrayContaining(['ach_tower_2', 'ach_rewritten', 'ach_defy_prophecy']));
    expect(won({ broken: 3, footnotes: 0, refused: 3 }, { result: 'loss' })).not.toContain('ach_tower_2');
    expect(applyGame(emptyProgress(), facts({ opponent: 'bot', matchMode: 'story', ranked: false }), 'now').unlocked).not.toContain('ach_tower_2');
  });

  it('Tower 3 achievements: Green Fingers, Light Footed, Hedge Fund', () => {
    const won = (groundskeeper: GameFacts['groundskeeper'], over: Partial<GameFacts> = {}) =>
      applyGame(emptyProgress(), facts({ opponent: 'bot', matchMode: 'story', ranked: false, groundskeeper, ...over }), 'now').unlocked;
    expect(won({ trampled: 2, hedges: 3 })).toContain('ach_tower_3');
    expect(won({ trampled: 2, hedges: 3 })).not.toContain('ach_light_footed');
    expect(won({ trampled: 0, hedges: 6 })).toEqual(expect.arrayContaining(['ach_tower_3', 'ach_light_footed', 'ach_hedge_fund']));
    expect(won({ trampled: 0, hedges: 6 }, { result: 'loss' })).not.toContain('ach_tower_3');
  });

  it('game achievements: Fully Loaded, Mismatched Socks and Purist', () => {
    const story = facts({ opponent: 'bot', matchMode: 'story', ranked: false, maxTrinketsOnCard: 2 });
    expect(applyGame(emptyProgress(), story, 'now').unlocked).toContain('ach_full_sockets');
    expect(applyGame(emptyProgress(), facts({ setsUsed: 3 }), 'now').unlocked).toContain('ach_mixed_set');
    expect(applyGame(emptyProgress(), facts({ setsUsed: 3, upgraded: true }), 'now').unlocked).not.toContain('ach_mixed_set');
    let progress = emptyProgress();
    for (let i = 0; i < 10; i += 1) progress = applyGame(progress, facts({ gameId: `p${i}`, draftMastery: 5 }), 'now').progress;
    expect(progress.unlocked.ach_base_instinct).toBe('now');
  });

  it('Crumb Royalty unlocks with the last Modifiers achievement', () => {
    const modifier = ACHIEVEMENTS.filter(def => def.category === 'modifier').map(def => def.id);
    const unlocked = Object.fromEntries(modifier.slice(1).map(id => [id, 'then']));
    const base = { ...emptyProgress(), unlocked };
    expect(achievementGoal('ach_crumb_crown', base)).toEqual({ current: modifier.length - 1, goal: modifier.length });
    const all = mergeProgress(base, { ...emptyProgress(), unlocked: { [modifier[0]]: 'then' } }, {}, 'now').progress;
    expect(all.unlocked.ach_crumb_crown).toBe('now');
  });

  it('about 10 Mythic items plus the uber-rare ones, each with a known source', () => {
    const mythic = COLLECTION.filter(item => item.rarity === 'mythic');
    expect(mythic.length).toBeGreaterThanOrEqual(9);
    // About 10 at launch (owner decision 4), plus 3 to 5 uber-rare rewards for the hardest collections.
    expect(mythic.length).toBeLessThanOrEqual(15);
  });
});
