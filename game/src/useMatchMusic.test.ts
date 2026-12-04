import { describe, expect, it } from 'vitest';
import { LOW_TIME_MS, resultSound, tickSecond } from './useMatchMusic';

describe('resultSound', () => {
  it('is from the player side, and a win for someone on a shared device', () => {
    expect(resultSound('white', 'white')).toBe('win');
    expect(resultSound('black', 'white')).toBe('loss');
    expect(resultSound('draw', 'black')).toBe('draw');
    expect(resultSound('black', null)).toBe('win');
  });
});

describe('tickSecond', () => {
  it('ticks each whole second in the last 20 seconds', () => {
    expect(tickSecond(true, false, LOW_TIME_MS)).toBe(20);
    expect(tickSecond(true, false, 19_001)).toBe(20);
    expect(tickSecond(true, false, 19_000)).toBe(19);
    expect(tickSecond(true, false, 1)).toBe(1);
  });

  it('does not tick with time to spare, at zero, untimed, off screen or after the game', () => {
    expect(tickSecond(true, false, LOW_TIME_MS + 1)).toBeNull();
    expect(tickSecond(true, false, 0)).toBeNull();
    expect(tickSecond(true, false, null)).toBeNull();
    expect(tickSecond(false, false, 5_000)).toBeNull();
    expect(tickSecond(true, true, 5_000)).toBeNull();
  });
});
