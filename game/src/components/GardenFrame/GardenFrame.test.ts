import { describe, expect, it } from 'vitest';
import { frameLookFor } from './frameLook';

describe('board frame look by Tower', () => {
  it('gives Tower 2 the clock bezel and Tower 3 the garden rim', () => {
    expect(frameLookFor(2, false)).toBe('clock');
    expect(frameLookFor(2, true)).toBe('clockBoss');
    expect(frameLookFor(3, false)).toBe('garden');
    expect(frameLookFor(3, true)).toBe('gardenBoss');
    expect(frameLookFor(4, false)).toBe('mirror');
    expect(frameLookFor(4, true)).toBe('mirrorBoss');
    expect(frameLookFor(5, false)).toBe('flock');
    expect(frameLookFor(5, true)).toBe('flockBoss');
    expect(frameLookFor(1, true)).toBeUndefined();
    expect(frameLookFor(undefined, false)).toBeUndefined();
  });
});
