import { describe, expect, it } from 'vitest';
import { FEATHER_COUNT, FEATHER_MS, FEATHER_STAGGER_MS, featherPath } from './SolvedFeathers';

describe('solved feathers', () => {
  it('fans every feather upward, from left to right', () => {
    const paths = Array.from({ length: FEATHER_COUNT }, (_, i) => featherPath(i, FEATHER_COUNT));
    for (const p of paths) expect(p.dy).toBeLessThan(0);
    expect(paths[0]!.dx).toBeLessThan(0);
    expect(paths[FEATHER_COUNT - 1]!.dx).toBeGreaterThan(0);
  });
  it('ends inside 900 ms at Normal speed', () => {
    expect(FEATHER_MS + (FEATHER_COUNT - 1) * FEATHER_STAGGER_MS).toBeLessThan(900);
  });
});
