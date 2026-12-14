import { describe, expect, it } from 'vitest';
import { MOVE_BEATS_MS, isCaptureRemoval, FAKE_DOT_BEAT_MS, FIZZLE_POP_MS, FIZZLE_SWELL_MS, NOPE_AT_MS, NOPE_MS } from './moveFeel';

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

describe('Recalculating… fake dot beat', () => {
  it('fizzles, shakes, then passes the turn, all under 500 ms at Normal', () => {
    expect(FAKE_DOT_BEAT_MS).toBeLessThan(500);
    // The shake starts while the dot pops, and both are done before the turn passes.
    expect(NOPE_AT_MS).toBeLessThan(FIZZLE_SWELL_MS + FIZZLE_POP_MS);
    expect(FIZZLE_SWELL_MS + FIZZLE_POP_MS).toBeLessThanOrEqual(FAKE_DOT_BEAT_MS);
    expect(NOPE_AT_MS + NOPE_MS).toBeLessThanOrEqual(FAKE_DOT_BEAT_MS);
  });
});
