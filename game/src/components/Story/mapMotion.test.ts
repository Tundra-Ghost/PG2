import { describe, expect, it } from 'vitest';
import { HOP_MS, INK_AFTER_HOP_MS, INK_MS, INK_STAGGER_MS, STAMP_DELAY_MS, STAMP_MS, hopFrom, mapMotionMs } from './mapMotion';

describe('hopFrom', () => {
  it('hops from where this run last stood', () => {
    expect(hopFrom(new Map([['1:7', 'start']]), '1:7', 'f1a')).toBe('start');
    expect(hopFrom(new Map([['1:7', 'f1a']]), '1:7', 'f2b')).toBe('f1a');
  });
  it('does not hop when nothing moved, after a reload, or in another run', () => {
    expect(hopFrom(new Map([['1:7', 'f2b']]), '1:7', 'f2b')).toBeNull();
    expect(hopFrom(new Map([['1:7', 'start']]), '1:7', null)).toBeNull();
    expect(hopFrom(new Map(), '1:7', 'f2b')).toBeNull();
    expect(hopFrom(new Map([['2:9', 'f1a']]), '1:7', 'f2b')).toBeNull();
  });
});

describe('mapMotionMs', () => {
  it('keeps an arrival with three open paths under 900 ms at Normal', () => {
    expect(mapMotionMs(true, 3)).toBe(INK_AFTER_HOP_MS + 2 * INK_STAGGER_MS + INK_MS);
    expect(mapMotionMs(true, 3)).toBeLessThanOrEqual(900);
  });
  it('covers the hop and stamp even with no open path (the run is over)', () => {
    expect(mapMotionMs(true, 0)).toBe(Math.max(HOP_MS, STAMP_DELAY_MS + STAMP_MS));
  });
  it('only inks the paths in when the map opens without a new floor cleared', () => {
    expect(mapMotionMs(false, 2)).toBe(INK_STAGGER_MS + INK_MS);
    expect(mapMotionMs(false, 0)).toBe(0);
  });
});
