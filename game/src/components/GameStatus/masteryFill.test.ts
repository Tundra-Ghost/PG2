import { describe, expect, it } from 'vitest';
import { MASTERY_LEVELS, masteryLevel } from '@pigeon-chess/game-core';
import { barAt, crossedLevel, fillXp } from './masteryFill';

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

describe('barAt', () => {
  it('shows the old XP solid and the gain striped within one level', () => {
    // Mastery 2 runs 15 to 45: 20 XP is 5 in, 26 is 11 in.
    expect(barAt(20, 26)).toEqual({ from: (5 / 30) * 100, to: (11 / 30) * 100, level: 2 });
    expect(barAt(20, 20)).toEqual({ from: (5 / 30) * 100, to: (5 / 30) * 100, level: 2 });
  });
  it('starts the bar again from empty once the fill passes a level', () => {
    expect(barAt(40, 50)).toEqual({ from: 0, to: (5 / 45) * 100, level: 3 });
  });
  it('is full at Mastery 5', () => {
    expect(barAt(150, 170)).toEqual({ from: 100, to: 100, level: 5 });
  });
});
