import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { getItem } from './catalog';
import { DROP_CHANCE, DROP_POOL, storyDrop } from './drops';
import { slotsFor, fitsSlot } from './trinkets';

describe('Story Trinket drops', () => {
  it('has a pool of Trinkets that each fit their card', () => {
    expect(DROP_POOL.length).toBeGreaterThanOrEqual(4);
    for (const id of DROP_POOL) {
      const item = getItem(id)!;
      expect(slotsFor(item.card!).some(slot => fitsSlot(item, slot.colour, item.card!)), id).toBe(true);
    }
  });

  it('is seeded: the same win always gives the same answer', () => {
    for (let match = 0; match < 20; match += 1) expect(storyDrop(1234, match)).toBe(storyDrop(1234, match));
  });

  it('drops about 1 win in 6', () => {
    let drops = 0;
    const tries = 6000;
    for (let i = 0; i < tries; i += 1) if (storyDrop(i * 7919, i % 12)) drops += 1;
    expect(drops / tries).toBeGreaterThan(1 / DROP_CHANCE - 0.03);
    expect(drops / tries).toBeLessThan(1 / DROP_CHANCE + 0.03);
  });
});
