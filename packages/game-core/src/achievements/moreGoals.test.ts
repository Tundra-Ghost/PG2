import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS } from '../modifiers/data';
import {
  ACHIEVEMENTS,
  ELO_MILESTONES,
  FEED_ACHIEVEMENTS,
  SERVER_ONLY_ACHIEVEMENTS,
  applyGame,
  applyStats,
  emptyProgress,
  mergeProgress,
  scopeLabel,
  type GameFacts,
} from './index';

const NOW = '2026-12-04T12:00:00.000Z';
let n = 0;

function facts(over: Partial<GameFacts> = {}): GameFacts {
  n += 1;
  return {
    gameId: `g-${n}`,
    opponent: 'bot',
    matchMode: 'quick',
    ranked: false,
    bot: 'pigeon',
    friendChallenge: false,
    result: 'win',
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

function play(games: Partial<GameFacts>[]) {
  let progress = emptyProgress();
  const unlocked: string[] = [];
  for (const game of games) {
    const update = applyGame(progress, facts(game), NOW);
    progress = update.progress;
    unlocked.push(...update.unlocked);
  }
  return { progress, unlocked };
}

const byId = (id: string) => ACHIEVEMENTS.find(def => def.id === id)!;
const graduation = (track: 'basics' | 'modifiers'): Partial<GameFacts> => ({
  bot: 'chick',
  coachTrack: track,
  drafted: track === 'modifiers' ? ['MOD-C010'] : null,
  modifiers: track === 'modifiers' ? ['MOD-C010'] : [],
});

describe('achievement names', () => {
  it('never shares a name with a modifier card', () => {
    const cards = new Set(ALL_MODIFIERS.map(card => card.name.toLowerCase()));
    expect(ACHIEVEMENTS.filter(def => cards.has(def.name.toLowerCase())).map(def => def.name)).toEqual([]);
  });

  it('gives every achievement a unique name', () => {
    const names = ACHIEVEMENTS.map(def => def.name.toLowerCase());
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });
});

describe('mega-rare and the Discord feed', () => {
  it('marks mega-rare cards as rare and server-checked', () => {
    const mega = ACHIEVEMENTS.filter(def => def.megaRare);
    expect(mega.map(def => def.id).sort()).toEqual(['ach_big_finish', 'ach_bird_of_prey', 'ach_fully_feathered', 'ach_hall_of_frames', 'ach_living_legend', 'ach_mythic_hoard', 'ach_unstoppable']);
    for (const def of mega) {
      expect(def.rare, def.id).toBe(true);
      expect(SERVER_ONLY_ACHIEVEMENTS, def.id).toContain(def.id);
    }
  });

  it('feeds mega-rare cards and the 1400, 1600, 1800 and 2000 ELO milestones, nothing a browser can grant', () => {
    expect(ELO_MILESTONES).toEqual(['ach_ladder_climber', 'ach_city_master', 'ach_sky_king', 'ach_bird_of_prey']);
    expect([...FEED_ACHIEVEMENTS].sort()).toEqual(
      ['ach_bird_of_prey', 'ach_city_master', 'ach_fully_feathered', 'ach_hall_of_frames', 'ach_ladder_climber', 'ach_living_legend', 'ach_mythic_hoard', 'ach_sky_king', 'ach_unstoppable'],
    );
    for (const id of FEED_ACHIEVEMENTS) expect(SERVER_ONLY_ACHIEVEMENTS).toContain(id);
  });

  it('never takes a mega-rare unlock from a browser', () => {
    const browser = { ...emptyProgress(), unlocked: { ach_unstoppable: NOW }, counters: { ach_unstoppable: 10, masteryLevel5Count: 50 } };
    const merged = mergeProgress(emptyProgress(), browser, { trusted: false }, NOW);
    expect(merged.unlocked).toEqual([]);
  });
});

describe('every new card says where to earn it', () => {
  it('has a where line', () => {
    const ids = [
      'ach_coach_graduate', 'ach_honor_roll', 'ach_tag_team', 'ach_safe_hands', 'ach_bench_warmer', 'ach_unstoppable',
      'ach_bird_of_prey', 'ach_birds_of_a_feather', 'ach_costume_party', 'ach_pocket_lint', 'ach_showroom',
      'ach_regular_rotation', 'ach_living_legend', 'ach_brain_teaser', 'ach_puzzle_box', 'ach_film_study',
    ];
    for (const id of ids) expect(scopeLabel(byId(id)), id).toBeTruthy();
    expect(scopeLabel(byId('ach_brain_teaser'))).toBe('Puzzles');
    expect(scopeLabel(byId('ach_costume_party'))).toBe('Ranked or Pigeon+');
  });
});

describe('Coach', () => {
  it('counts a graduation match, and both tracks for Honor Roll', () => {
    const one = play([graduation('basics')]);
    expect(one.unlocked).toContain('ach_coach_graduate');
    expect(one.unlocked).not.toContain('ach_honor_roll');
    const again = play([graduation('basics'), graduation('basics')]);
    expect(again.unlocked).not.toContain('ach_honor_roll');
    expect(play([graduation('basics'), graduation('modifiers')]).unlocked).toContain('ach_honor_roll');
  });

  it('ignores a quick resign or a game against another bot', () => {
    expect(play([{ ...graduation('basics'), myMoves: 2 }]).unlocked).not.toContain('ach_coach_graduate');
    expect(play([{ ...graduation('basics'), bot: 'pigeon' }]).unlocked).not.toContain('ach_coach_graduate');
  });
});

describe('2v1', () => {
  const team: Partial<GameFacts> = { opponent: 'online', matchMode: 'online', bot: null, twoVsOne: true };
  it('needs 5 2v1 wins for Tag Team; plain online wins do not count', () => {
    expect(play(Array.from({ length: 4 }, () => team)).unlocked).not.toContain('ach_tag_team');
    expect(play(Array.from({ length: 5 }, () => team)).unlocked).toContain('ach_tag_team');
    expect(play(Array.from({ length: 5 }, () => ({ ...team, twoVsOne: undefined }))).unlocked).not.toContain('ach_tag_team');
  });

  it('gives Safe Hands for a 2v1 win with no piece lost', () => {
    expect(play([{ ...team, piecesLost: 0 }]).unlocked).toContain('ach_safe_hands');
    expect(play([{ ...team, piecesLost: 1 }]).unlocked).not.toContain('ach_safe_hands');
    expect(play([{ piecesLost: 0, twoVsOne: true }]).unlocked).not.toContain('ach_safe_hands');
  });
});

describe('piece sets', () => {
  it('gives Birds of a Feather for a win with only the Pigeon Set', () => {
    expect(play([{ pieceSets: ['pigeon'] }]).unlocked).toContain('ach_birds_of_a_feather');
    expect(play([{ pieceSets: ['pigeon', 'classic'] }]).unlocked).not.toContain('ach_birds_of_a_feather');
    expect(play([{ pieceSets: ['pigeon'], bot: 'chick' }]).unlocked).not.toContain('ach_birds_of_a_feather');
  });

  it('collects the main set of 5 wins for Costume Party', () => {
    expect(play([{ pieceSets: ['classic', 'pigeon', 'crayon', 'ascii', 'fungal'] }]).unlocked).not.toContain('ach_costume_party');
    const four = [['classic'], ['pigeon'], ['crayon', 'fungal'], ['ascii']].map(pieceSets => ({ pieceSets }));
    expect(play(four).unlocked).not.toContain('ach_costume_party');
    expect(play([...four, { pieceSets: ['fungal'], result: 'loss' as const }]).unlocked).not.toContain('ach_costume_party');
    expect(play([...four, { pieceSets: ['fungal'] }]).unlocked).toContain('ach_costume_party');
  });
});

describe('ranked', () => {
  const ranked: Partial<GameFacts> = { opponent: 'online', matchMode: 'online', ranked: true, bot: null };
  it('needs 10 ranked wins in a row for Unstoppable; a loss resets it', () => {
    expect(play(Array.from({ length: 10 }, () => ranked)).unlocked).toContain('ach_unstoppable');
    const broken = [...Array.from({ length: 9 }, () => ranked), { ...ranked, result: 'loss' as const }, ranked];
    expect(play(broken).unlocked).not.toContain('ach_unstoppable');
  });

  it('counts 50 ranked games of any result for Bench Warmer', () => {
    expect(play(Array.from({ length: 50 }, () => ({ ...ranked, result: 'loss' as const }))).unlocked).toContain('ach_bench_warmer');
  });
});

describe('stats', () => {
  it('unlocks the Scrapbook, Mastery, ELO, puzzle and replay cards from their stats', () => {
    const { unlocked } = applyStats(
      emptyProgress(),
      { elo: 2000, itemsFound: 25, fullSets: 3, masteryLevel3Count: 10, masteryLevel5Count: 50, puzzlesSolved: 4, replaysWatched: 20 },
      NOW,
    );
    for (const id of [
      'ach_bird_of_prey', 'ach_pocket_lint', 'ach_showroom', 'ach_regular_rotation',
      'ach_living_legend', 'ach_brain_teaser', 'ach_puzzle_box', 'ach_film_study',
    ]) {
      expect(unlocked, id).toContain(id);
    }
    const short = applyStats(emptyProgress(), { elo: 1999, puzzlesSolved: 3, replaysWatched: 19 }, NOW).unlocked;
    expect(short).not.toContain('ach_bird_of_prey');
    expect(short).not.toContain('ach_puzzle_box');
    expect(short).not.toContain('ach_film_study');
  });
});
