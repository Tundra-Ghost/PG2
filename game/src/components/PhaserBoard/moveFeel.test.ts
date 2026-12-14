import { describe, expect, it } from 'vitest';
import { MOVE_BEATS_MS } from './moveFeel';

describe('everyday move beats', () => {
  it('each stays under 250 ms at Normal speed', () => {
    for (const [beat, ms] of Object.entries(MOVE_BEATS_MS)) expect(ms, beat).toBeLessThan(250);
  });
});
