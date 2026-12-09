import { describe, expect, it } from 'vitest';
import { MASTERY_LEVELS, masteryLevel } from '@pigeon-chess/game-core';
import { crossedLevel, fillXp } from './masteryFill';

describe('Card Mastery bar fill', () => {
  it('starts at the old XP and ends at the new XP', () => {
    expect(fillXp(10, 40, 0)).toBe(10);
    expect(fillXp(10, 40, 1)).toBe(40);
    expect(fillXp(10, 40, 2)).toBe(40);
  });
  it('eases out: past halfway at the halfway time', () => {
    expect(fillXp(0, 100, 0.5)).toBeGreaterThan(50);
  });
  it('notices passing a level, once', () => {
    const edge = MASTERY_LEVELS[1]!;
    expect(crossedLevel(edge - 1, edge)).toBe(true);
    expect(crossedLevel(edge, edge + 1)).toBe(false);
    expect(masteryLevel(edge)).toBe(2);
  });
});
