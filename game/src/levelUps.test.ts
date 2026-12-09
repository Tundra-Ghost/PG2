import { describe, expect, it } from 'vitest';
import { emptyMastery, MASTERY_LEVELS } from './gameCoreLite';
import { levelUpLine, levelUpRows } from './levelUps';
import { barAt } from './components/GameStatus/masteryFill';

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

  it('gives each row the bar to the next Mastery and the part this game added', () => {
    // Minesweeper: 30 XP, 8 from this game, at Mastery 2 (15 to 45): 15 of 30, the last 8 new.
    const [mines] = levelUpRows({ 'MOD-A014': 8 }, at({ 'MOD-A014': 30 }));
    expect(mines!.progress).toEqual({ into: 15, need: 30, gainedHere: 8 });
    // A level-up: only the XP past the new level counts on the new bar.
    const [yeet] = levelUpRows({ 'MOD-C009': 6 }, at({ 'MOD-C009': MASTERY_LEVELS[2] + 2 }));
    expect(yeet!.progress).toEqual({ into: 2, need: MASTERY_LEVELS[3] - MASTERY_LEVELS[2], gainedHere: 2 });
    // Mastery 5: no next level.
    const [top] = levelUpRows({ 'MOD-E001': 5 }, at({ 'MOD-E001': MASTERY_LEVELS[4] + 10 }));
    expect(top!.progress).toBeNull();
  });

  it('ends the animated bar where the static one stood', () => {
    const cases: [string, number, number][] = [['MOD-A014', 8, 30], ['MOD-C009', 6, MASTERY_LEVELS[2] + 2], ['MOD-C009', 40, MASTERY_LEVELS[3] + 3], ['MOD-A001', 8, 165]];
    for (const [id, gained, total] of cases) {
      const [row] = levelUpRows({ [id]: gained }, at({ [id]: total }));
      const bar = barAt(row!.xp - row!.gained, row!.xp);
      const p = row!.progress;
      expect(bar.to).toBeCloseTo(p ? (p.into / p.need) * 100 : 100);
      expect(bar.from).toBeCloseTo(p ? ((p.into - p.gainedHere) / p.need) * 100 : 100);
      expect(bar.level).toBe(row!.level);
    }
  });
});
