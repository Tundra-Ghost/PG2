import { describe, expect, it } from 'vitest';
import { STARTING_PACK_SIZE } from '@pigeon-chess/game-core';
import { PACK_FLIP_MS, PACK_STAGGER_MS } from './Satchel';

describe('Story shop motion (task 20)', () => {
  it('the starting pack reveal ends within 400 ms', () => {
    expect(PACK_STAGGER_MS * (STARTING_PACK_SIZE - 1) + PACK_FLIP_MS).toBeLessThan(400);
  });
});
