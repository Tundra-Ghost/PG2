import { describe, expect, it } from 'vitest';
import { hourOfRound, markPosition } from './ClockFrame';

describe('clock frame', () => {
  it('lights one hour per round and goes round again', () => {
    expect(hourOfRound(1)).toBe(1);
    expect(hourOfRound(11)).toBe(11);
    expect(hourOfRound(12)).toBe(0);
    expect(hourOfRound(13)).toBe(1);
    expect(hourOfRound(0)).toBe(1);
  });

  it('puts twelve at the top middle and three on the right edge', () => {
    expect(markPosition(0)).toMatchObject({ x: 50, y: 0 });
    const three = markPosition(3);
    expect(three.x).toBeCloseTo(100);
    expect(three.y).toBeCloseTo(50);
    expect(markPosition(6).y).toBeCloseTo(100);
  });
});
