import { describe, expect, it } from 'vitest';
import { PACK_FLIP_MS, PACK_STAGGER_MS } from './Satchel';

describe('Story shop motion (task 20)', () => {
  it('the five-napkin pack reveal ends within 400 ms', () => {
    expect(PACK_STAGGER_MS * 4 + PACK_FLIP_MS).toBeLessThan(400);
  });
});
