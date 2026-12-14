import { describe, expect, it } from 'vitest';
import { MOVE_BEATS_MS, isCaptureRemoval } from './moveFeel';

describe('everyday move beats', () => {
  it('each stays under 250 ms at Normal speed', () => {
    for (const [beat, ms] of Object.entries(MOVE_BEATS_MS)) expect(ms, beat).toBeLessThan(250);
  });
});

describe('isCaptureRemoval', () => {
  it('counts a piece taken where another now stands, en passant, or a card strike', () => {
    expect(isCaptureRemoval({ piece: { id: 'w1' } })).toBe(true);
    expect(isCaptureRemoval({ cue: { kind: 'enPassant' } })).toBe(true);
    expect(isCaptureRemoval({ burst: { kind: 'yeet' } })).toBe(true);
  });
  it('does not count a piece going out of sight: into fog, invisible, or dark', () => {
    expect(isCaptureRemoval({ isHidden: true, piece: { id: 'b1' } })).toBe(false);
    expect(isCaptureRemoval({})).toBe(false);
    expect(isCaptureRemoval(undefined)).toBe(false);
  });
});
