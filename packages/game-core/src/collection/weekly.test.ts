import { describe, expect, it } from 'vitest';
import type { GameFacts } from '../achievements/facts';
import { ALL_MODIFIERS } from '../modifiers/data';
import { MODIFIER_IDS } from '../modifiers/ids';
import { applyMasteryGame, cardGameXp, emptyMastery, isPassiveCard } from './mastery';
import { modifierOfTheWeek, weekBounds, weeklyRotation, weekNumber, WEEKLY_MASTERY_BONUS } from './weekly';

describe('Modifier of the Week', () => {
  it('weeks run Monday 00:00 UTC to the next Monday', () => {
    // 7 Dec 2026 is a Monday.
    const monday = weekNumber('2026-12-07T00:00:00.000Z');
    expect(weekNumber('2026-12-06T23:59:59.999Z')).toBe(monday - 1);
    expect(weekNumber('2026-12-13T23:59:59.999Z')).toBe(monday);
    expect(weekNumber('2026-12-14T00:00:00.000Z')).toBe(monday + 1);
    expect(weekBounds(monday)).toEqual({ start: '2026-12-07T00:00:00.000Z', end: '2026-12-14T00:00:00.000Z' });
  });

  it('is the same card all week, for everyone', () => {
    const card = modifierOfTheWeek('2026-12-08T10:00:00.000Z');
    expect(modifierOfTheWeek('2026-12-07T00:00:00.000Z')).toBe(card);
    expect(modifierOfTheWeek('2026-12-13T23:00:00.000Z')).toBe(card);
    expect(modifierOfTheWeek(Date.parse('2026-12-10T05:00:00.000Z'))).toBe(card);
  });

  it('features every card once before any repeats, never Whack-A-Mole', () => {
    const rotation = weeklyRotation();
    expect(new Set(rotation).size).toBe(rotation.length);
    expect(rotation).not.toContain(MODIFIER_IDS.whackAMole);
    expect(rotation.length).toBe(ALL_MODIFIERS.length - 1);
    const start = weekNumber('2026-12-07T12:00:00.000Z');
    const seen = new Set<string>();
    for (let w = 0; w < rotation.length; w++) seen.add(modifierOfTheWeek(weekBounds(start + w).start));
    expect(seen.size).toBe(rotation.length);
    expect(weeklyRotation()).toEqual(rotation);
  });
});

describe('Modifier of the Week Mastery bonus', () => {
  const now = '2026-12-08T12:00:00.000Z';
  const featured = modifierOfTheWeek(now);
  const other = weeklyRotation().find(id => id !== featured)!;
  const facts = (over: Partial<GameFacts>): GameFacts => ({
    gameId: `g-${Math.random()}`, opponent: 'bot', matchMode: 'quick', ranked: false, bot: 'pigeon', friendChallenge: false,
    result: 'win', ending: 'checkmate', drawReason: null, myMoves: 30, piecesLost: 0, maxDeficit: 0, enPassant: 0,
    promotions: [], piecesLeft: 16, modifiers: [featured, other], drafted: [featured, other], draftCost: 2, usedRandom: false, fog: false,
    cursed: false, timeControl: 'untimed', clockLeftMs: null, theirMoves: 30, cardUse: {},
    ...over,
  });

  it('a win with the featured card earns it 25% more; the other card earns as usual', () => {
    const { gained } = applyMasteryGame(emptyMastery(), facts({}), now);
    expect(gained[featured]).toBe(Math.round(cardGameXp(undefined, true, isPassiveCard(featured)) * WEEKLY_MASTERY_BONUS));
    expect(gained[other]).toBe(cardGameXp(undefined, true, isPassiveCard(other)));
  });

  it('a loss earns no bonus, and next week the card is plain again', () => {
    const lost = applyMasteryGame(emptyMastery(), facts({ result: 'loss' }), now);
    expect(lost.gained[featured]).toBe(cardGameXp(undefined, false, isPassiveCard(featured)));
    const later = applyMasteryGame(emptyMastery(), facts({}), weekBounds(weekNumber(now) + 1).start);
    if (modifierOfTheWeek(weekBounds(weekNumber(now) + 1).start) !== featured) {
      expect(later.gained[featured]).toBe(cardGameXp(undefined, true, isPassiveCard(featured)));
    }
  });
});
