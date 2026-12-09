import { describe, expect, it } from 'vitest';
import { LANDING_WAIT_MS, landingDelay } from './landing';

describe('landingDelay', () => {
  it('does not wait when nothing is landing', () => {
    expect(landingDelay([])).toBe(0);
    expect(landingDelay([0, 0])).toBe(0);
  });
  it('waits for the last landing', () => {
    // A Relaxed hop with 120 ms left plus its 90 ms squash, and a glide with 40 ms left.
    expect(landingDelay([210, 40])).toBe(210);
  });
  it('never waits longer than the cap', () => {
    expect(landingDelay([900])).toBe(LANDING_WAIT_MS);
    expect(landingDelay([900], 300)).toBe(300);
  });
});
