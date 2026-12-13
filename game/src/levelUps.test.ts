import { describe, expect, it } from 'vitest';
import { emptyMastery, MASTERY_LEVELS } from './gameCoreLite';
import { levelUpLine, levelUpRows, levelUpRowsFromGain, masteryBarAt } from './levelUps';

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
    expect(levelUpLine(top!)).toBe('+5 XP · Mastery 5 · Max');
  });

  it('draws the bar at any point while the XP counts up (the fill animation)', () => {
    // Minesweeper 22 -> 30 XP (Mastery 2 runs 15 to 45): halfway at 26, 7 of 30 were there before.
    const [row] = levelUpRows({ 'MOD-A014': 8 }, at({ 'MOD-A014': 30 }));
    expect(masteryBarAt(row!, 26)).toEqual({ level: 2, into: 11, need: 30, beforeInto: 7 });
    expect(masteryBarAt(row!)).toEqual({ level: 2, into: 15, need: 30, beforeInto: 7 });
    // YEET 41 -> 47 crosses Mastery 3 at 45: before it the old bar, after it a fresh bar of new XP only.
    const [yeet] = levelUpRows({ 'MOD-C009': 6 }, at({ 'MOD-C009': 47 }));
    expect(masteryBarAt(yeet!, 43)).toMatchObject({ level: 2, into: 28, beforeInto: 26 });
    expect(masteryBarAt(yeet!, 47)).toMatchObject({ level: 3, into: 2, beforeInto: 0 });
  });
});

describe('Card Mastery from an online or 2v1 game (#990)', () => {
  it('builds the same rows as a bot match from the server\'s view', () => {
    const save = { ...emptyMastery(), cards: { 'MOD-C001': { xp: MASTERY_LEVELS[1] + 1, day: '', dayXp: 0 } } };
    expect(levelUpRowsFromGain({ gained: { 'MOD-C001': 4 }, xp: { 'MOD-C001': MASTERY_LEVELS[1] + 1 } })).toEqual(levelUpRows({ 'MOD-C001': 4 }, save));
  });

  it('new client, old server: no gain sent means no rows, and nothing breaks', () => {
    expect(levelUpRowsFromGain(undefined)).toEqual([]);
    expect(levelUpRowsFromGain(null)).toEqual([]);
  });

  it('skips a card this client does not know (a newer server\'s card)', () => {
    expect(levelUpRowsFromGain({ gained: { 'MOD-NOT-YET': 5 }, xp: { 'MOD-NOT-YET': 5 } })).toEqual([]);
  });
});
