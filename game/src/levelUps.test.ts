import { describe, expect, it } from 'vitest';
import { emptyMastery, MASTERY_LEVELS } from './gameCoreLite';
import { levelUpLine, levelUpRows } from './levelUps';

const at = (cards: Record<string, number>) => ({ ...emptyMastery(), cards: Object.fromEntries(Object.entries(cards).map(([id, xp]) => [id, { xp, day: '', dayXp: 0 }])) });

describe('level-up list', () => {
  it('lists each card that gained XP, with a level-up and the pick it opened', () => {
    // YEET crosses Mastery 4 (a Quirk), Lava crosses Mastery 2 (a Style), MOD-C001 only gains XP.
    const mastery = at({ 'MOD-C009': MASTERY_LEVELS[3] + 1, 'MOD-A002': MASTERY_LEVELS[1], 'MOD-C001': 3 });
    const rows = levelUpRows({ 'MOD-C009': 5, 'MOD-A002': 4, 'MOD-C001': 3 }, mastery);
    expect(rows.map(row => [row.id, row.level, row.leveledUp, row.unlocked])).toEqual([
      ['MOD-C009', 4, true, ['quirk']],
      ['MOD-A002', 2, true, ['style']],
      ['MOD-C001', 1, false, []],
    ]);
    expect(levelUpLine(rows[0])).toBe('+5 XP · Mastery 4! · pick a Quirk');
    expect(levelUpLine(rows[2])).toBe('+3 XP · Mastery 1');
  });

  it('a level-up with nothing to pick has no unlock (no Styles or Quirks on that card)', () => {
    const rows = levelUpRows({ 'MOD-C001': 4 }, at({ 'MOD-C001': MASTERY_LEVELS[1] + 1 }));
    expect(rows[0]).toMatchObject({ level: 2, leveledUp: true, unlocked: [] });
  });

  it('shows nothing for a game that gave no XP', () => {
    expect(levelUpRows({}, at({}))).toEqual([]);
  });
});
