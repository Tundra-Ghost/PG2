import { describe, expect, it } from 'vitest';
import { masteryLevel } from '@pigeon-chess/game-core';
import { parseDevMastery, withDevMastery } from './devMastery';

describe('dev Mastery shortcut', () => {
  it('reads cards by id or name, with a level from 1 to 5', () => {
    expect(parseDevMastery('?devMastery=MOD-C009:4', true)).toEqual([{ card: 'MOD-C009', level: 4 }]);
    expect(parseDevMastery('?devMastery=dirt hut:3,yeet:5', true)?.map(p => p.level)).toEqual([3, 5]);
    expect(parseDevMastery('?devMastery=MOD-C009:9', true)).toBeNull();
    expect(parseDevMastery('?devMastery=no-such-card:2', true)).toBeNull();
  });

  it('is refused in a production build', () => {
    expect(parseDevMastery('?devMastery=MOD-C009:4', false)).toBeNull();
  });

  it('sets the local save to exactly that level, and keeps the rest', () => {
    const before = withDevMastery(null, [{ card: 'MOD-A001', level: 2 }]);
    const after = withDevMastery(before, [{ card: 'MOD-C009', level: 4 }]);
    expect(masteryLevel(after.save.mastery.cards['MOD-C009'].xp)).toBe(4);
    expect(masteryLevel(after.save.mastery.cards['MOD-A001'].xp)).toBe(2);
    expect(after.owner).toBeNull();
  });
});
