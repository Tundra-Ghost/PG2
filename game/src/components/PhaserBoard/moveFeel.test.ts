import { describe, expect, it } from 'vitest';
import { MOVE_BEATS_MS, isCaptureRemoval, newSpoilerMarks, FAKE_DOT_BEAT_MS, fakeDotBeatMs, fakeDotSqueeze, FIZZLE_POP_MS, FIZZLE_SWELL_MS, NOPE_AT_MS, NOPE_MS, TAP_LIFT, TAP_LIFT_MS, TAP_RISE, TAP_SETTLE_MS, tapLiftLook, HEAVY_FLASH_MS, HEAVY_POP, isHeavyCapture } from './moveFeel';
import { shownLook } from '../Board/boardView';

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

describe('the fake-dot beat at every Animation Speed', () => {
  it('scales with speed but never runs past 500 ms, since it holds input', () => {
    expect(fakeDotBeatMs(0.6)).toBeCloseTo(252);
    expect(fakeDotBeatMs(1)).toBe(420);
    expect(fakeDotBeatMs(1.4)).toBe(500);
    expect(fakeDotSqueeze(1)).toBe(1);
    expect(fakeDotSqueeze(0.6)).toBe(1);
  });

  it('squeezes the fizzle and shake with it, so both still end before the turn passes', () => {
    const scale = 1.4;
    const k = fakeDotSqueeze(scale);
    expect((NOPE_AT_MS + NOPE_MS) * k * scale).toBeLessThanOrEqual(fakeDotBeatMs(scale));
    expect((FIZZLE_SWELL_MS + FIZZLE_POP_MS) * k * scale).toBeLessThanOrEqual(fakeDotBeatMs(scale));
  });
});

describe('newSpoilerMarks (a new Spoiler Alert mark rings once)', () => {
  it('rings only marks that just appeared', () => {
    expect(newSpoilerMarks(new Set(), ['e2'])).toEqual(['e2']);
    expect(newSpoilerMarks(new Set(['e2']), ['e2'])).toEqual([]);
    expect(newSpoilerMarks(new Set(['e2']), ['e2', 'g1'])).toEqual(['g1']);
  });

  it("rings the other side's mark landing on a square that was marked", () => {
    expect(newSpoilerMarks(new Set(['white:e4']), ['black:e4'])).toEqual(['black:e4']);
  });

  it('does not ring on the first picture', () => {
    expect(newSpoilerMarks(null, ['e2'])).toEqual([]);
  });
});

describe('heavy capture', () => {
  it('is for a Queen or Rook only, as the viewer sees it', () => {
    expect(isHeavyCapture('queen')).toBe(true);
    expect(isHeavyCapture('rook')).toBe(true);
    for (const t of ['pawn', 'knight', 'bishop', 'king', undefined]) expect(isHeavyCapture(t)).toBe(false);
  });
  it('pops bigger than an everyday capture, and its flash stays short', () => {
    expect(HEAVY_POP).toBeGreaterThan(1.12);
    expect(HEAVY_POP).toBeLessThan(1.3);
    expect(HEAVY_FLASH_MS).toBeLessThan(250);
  });
});

describe('heavy capture never gives a disguise away', () => {
  const queen = { id: 'b-q', type: 'queen', color: 'black' } as unknown as Parameters<typeof shownLook>[0]['piece'];
  it('is quiet for a Queen under a Shell Game cup or a Masquerade mask', () => {
    expect(isHeavyCapture(shownLook({ piece: queen, cup: 'enemy' }) ?? undefined)).toBe(false);
    expect(isHeavyCapture(shownLook({ piece: queen, masked: true }) ?? undefined)).toBe(false);
    expect(isHeavyCapture(shownLook({ piece: queen }) ?? undefined)).toBe(true);
  });
});

describe('tap lift', () => {
  it('rests at its plain size and origin, and lifts smaller than a drag', () => {
    expect(tapLiftLook(0, 64)).toEqual({ size: 64, originY: 0.5 });
    const top = tapLiftLook(1, 64);
    expect(top.size).toBeGreaterThan(64);
    expect(top.size).toBeLessThan(64 * 1.15);
    expect(TAP_LIFT).toBeLessThan(1.15);
  });
  it('draws the piece TAP_RISE px higher at the top, from its centre', () => {
    const { size, originY } = tapLiftLook(1, 64);
    expect((originY - 0.5) * size).toBeCloseTo(TAP_RISE);
  });
  it('lifts and settles quickly', () => {
    expect(TAP_LIFT_MS).toBeLessThanOrEqual(150);
    expect(TAP_SETTLE_MS).toBeLessThanOrEqual(TAP_LIFT_MS);
  });
});
