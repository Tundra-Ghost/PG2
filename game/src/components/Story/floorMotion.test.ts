import { describe, expect, it } from 'vitest';
import { CONFIRM_MS, DEAL_MS, DEAL_STAGGER_MS } from './floorMotion';

describe('Story floor motion', () => {
  it('deals three cards in well under half a second, and confirms a pick in under a quarter', () => {
    expect(2 * DEAL_STAGGER_MS + DEAL_MS).toBeLessThan(400);
    expect(CONFIRM_MS).toBeLessThan(250);
  });
});
