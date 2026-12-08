import { describe, expect, it } from 'vitest';
import type { GameFacts } from '../achievements/facts';
import { modifierOfTheWeek } from './weekly';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import {
  ABILITY_CARDS,
  isPassiveCard,
  MASTERY_LEVELS,
  MASTERY_XP,
  applyMasteryGame,
  cardGameXp,
  cardsAtLevel,
  emptyMastery,
  masteryLevel,
  masteryProgress,
  mergeMastery,
  normalizeMastery,
} from './mastery';

const LAVA = 'MOD-A002';
const YEET = 'MOD-C009';

function facts(over: Partial<GameFacts> = {}): GameFacts {
  return {
    gameId: 'g1', opponent: 'bot', matchMode: 'quick', ranked: false, bot: 'pigeon', friendChallenge: false,
    result: 'win', ending: 'checkmate', drawReason: null, myMoves: 30, piecesLost: 0, maxDeficit: 0, enPassant: 0,
    promotions: [], piecesLeft: 16, modifiers: [LAVA], drafted: [LAVA], draftCost: 2, usedRandom: false, fog: false,
    cursed: false, timeControl: 'untimed', clockLeftMs: null, theirMoves: 30, cardUse: {},
    ...over,
  };
}

const day = (d: number) => `2026-12-${String(d).padStart(2, '0')}T12:00:00.000Z`;

describe('Mastery test dates', () => {
  it('no test date features LAVA or YEET as Modifier of the Week (its bonus would change these numbers)', () => {
    for (let d = 1; d <= 31; d++) expect([LAVA, YEET]).not.toContain(modifierOfTheWeek(day(d)));
  });
});

describe('Mastery levels', () => {
  it('levels at the thresholds', () => {
    expect(masteryLevel(0)).toBe(1);
    MASTERY_LEVELS.forEach((need, index) => {
      expect(masteryLevel(need)).toBe(index + 1);
      if (need > 0) expect(masteryLevel(need - 1)).toBe(index);
    });
    expect(masteryProgress(MASTERY_LEVELS[4])).toBeNull();
    expect(masteryProgress(20)).toEqual({ level: 2, into: 5, need: 30 });
  });

  it('typical use takes about 40 games to level 5, good use far fewer', () => {
    // Typical: in play, the effect fires, wins half the time.
    const typical = (cardGameXp({ events: 1, abilityUses: 0, abilityCaptures: 0 }, true) + cardGameXp({ events: 1, abilityUses: 0, abilityCaptures: 0 }, false)) / 2;
    const games = MASTERY_LEVELS[4] / typical;
    expect(games).toBeGreaterThanOrEqual(35);
    expect(games).toBeLessThanOrEqual(45);
    const good = cardGameXp({ events: 3, abilityUses: 2, abilityCaptures: 1 }, true);
    expect(MASTERY_LEVELS[4] / good).toBeLessThanOrEqual(25);
  });

  it('successful use earns more than just being in play', () => {
    const idle = cardGameXp(undefined, false);
    expect(cardGameXp({ events: 1, abilityUses: 0, abilityCaptures: 0 }, false)).toBeGreaterThan(idle);
    expect(cardGameXp({ events: 0, abilityUses: 1, abilityCaptures: 1 }, false)).toBeGreaterThan(idle + 1);
    expect(cardGameXp(undefined, true)).toBeGreaterThan(idle);
    expect(cardGameXp({ events: 99, abilityUses: 99, abilityCaptures: 99 }, true)).toBe(MASTERY_XP.perGame);
  });

  it('a passive card counts as fired in every game, but only once', () => {
    const quiet = { events: 0, abilityUses: 0, abilityCaptures: 0 };
    expect(cardGameXp(quiet, false, true)).toBe(cardGameXp({ ...quiet, events: 1 }, false));
    expect(cardGameXp(undefined, true, true)).toBe(cardGameXp({ ...quiet, events: 1 }, true));
    expect(cardGameXp({ ...quiet, events: 1 }, false, true)).toBe(cardGameXp({ ...quiet, events: 1 }, false));
    expect(cardGameXp({ ...quiet, events: 3 }, false, true)).toBe(cardGameXp({ ...quiet, events: 3 }, false));
    // Typical passive use (in play, wins half) is about 40 games to level 5.
    const typical = (cardGameXp(quiet, true, true) + cardGameXp(quiet, false, true)) / 2;
    expect(MASTERY_LEVELS[4] / typical).toBeGreaterThanOrEqual(35);
    expect(MASTERY_LEVELS[4] / typical).toBeLessThanOrEqual(45);
  });

  it('knows which built cards have an ability', () => {
    const withAbility = modifierRegistry.getAll().filter(def => def.ability).map(def => def.id).sort();
    // A new card with an ability goes in ABILITY_CARDS (collection/mastery.ts).
    expect([...ABILITY_CARDS].sort()).toEqual(withAbility);
    expect(isPassiveCard(LAVA)).toBe(true);
    expect(isPassiveCard(YEET)).toBe(false);
  });
});

describe('Mastery from games', () => {
  it('gives each drafted card XP and reports level-ups', () => {
    const update = applyMasteryGame(emptyMastery(), facts({ drafted: [LAVA, YEET], cardUse: { [YEET]: { events: 0, abilityUses: 2, abilityCaptures: 1 } } }), day(1));
    expect(update.gained[LAVA]).toBe(5); // passive: played 2 + win 2 + fired 1
    expect(update.gained[YEET]).toBe(8);
    const near = { ...emptyMastery(), cards: { [LAVA]: { xp: 10, day: '', dayXp: 0 } } };
    expect(applyMasteryGame(near, facts({ gameId: 'g2' }), day(1)).levelUps).toEqual({ [LAVA]: 2 });
  });

  it('short games, local games and games without a draft give nothing', () => {
    expect(applyMasteryGame(emptyMastery(), facts({ myMoves: 9 })).gained).toEqual({});
    expect(applyMasteryGame(emptyMastery(), facts({ theirMoves: 9 })).gained).toEqual({});
    expect(applyMasteryGame(emptyMastery(), facts({ opponent: 'local' })).gained).toEqual({});
    expect(applyMasteryGame(emptyMastery(), facts({ drafted: null })).gained).toEqual({});
  });

  it('counts a game once', () => {
    const once = applyMasteryGame(emptyMastery(), facts(), day(1)).save;
    expect(applyMasteryGame(once, facts(), day(1)).save).toBe(once);
  });

  it('caps each card per day, and resets the next day', () => {
    let save = emptyMastery();
    for (let i = 0; i < 20; i += 1) save = applyMasteryGame(save, facts({ gameId: `g${i}` }), day(1)).save;
    expect(save.cards[LAVA].xp).toBe(MASTERY_XP.perDay);
    save = applyMasteryGame(save, facts({ gameId: 'next' }), day(2)).save;
    expect(save.cards[LAVA].xp).toBe(MASTERY_XP.perDay + 5);
  });

  it('counts only 3 friend challenges a day', () => {
    let save = emptyMastery();
    for (let i = 0; i < 5; i += 1) save = applyMasteryGame(save, facts({ gameId: `c${i}`, opponent: 'online', friendChallenge: true }), day(1)).save;
    expect(save.cards[LAVA].xp).toBe(15);
  });
});

describe('Mastery save', () => {
  it('normalizes away unknown cards and junk', () => {
    const save = normalizeMastery({ cards: { [LAVA]: { xp: 20.7, day: 'x', dayXp: 999 }, nope: { xp: 5 } }, recentGames: ['a', 3] }, id => id === LAVA);
    expect(save.cards).toEqual({ [LAVA]: { xp: 20, day: '', dayXp: MASTERY_XP.perDay } });
    expect(save.recentGames).toEqual(['a']);
  });

  it('merges keeping the higher XP per card, never the sum', () => {
    const a = { ...emptyMastery(), cards: { [LAVA]: { xp: 30, day: '', dayXp: 0 } } };
    const b = { ...emptyMastery(), cards: { [LAVA]: { xp: 20, day: '', dayXp: 0 }, [YEET]: { xp: 5, day: '', dayXp: 0 } } };
    expect(mergeMastery(a, b).cards).toEqual({ [LAVA]: a.cards[LAVA], [YEET]: b.cards[YEET] });
    expect(cardsAtLevel(mergeMastery(a, b), 2)).toEqual([LAVA]);
  });
});
