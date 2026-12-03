import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { getItem } from './catalog';
import { DROP_CHANCE, DROP_POOL, dropKey, duplicateDrop, storyDrop } from './drops';
import { MASTERY_XP } from './mastery';
import { emptyProgression } from './save';
import { slotsFor, fitsSlot } from './trinkets';

describe('Story Trinket drops', () => {
  it('has a pool of Trinkets that each fit their card', () => {
    expect(DROP_POOL.length).toBeGreaterThanOrEqual(4);
    for (const id of DROP_POOL) {
      const item = getItem(id)!;
      expect(slotsFor(item.card!).some(slot => fitsSlot(item, slot.colour, item.card!)), id).toBe(true);
    }
  });

  it('is seeded: fixed answers for a run, and different matches roll differently', () => {
    const run = Array.from({ length: 40 }, (_, match) => storyDrop(1234, match));
    expect(run).toMatchSnapshot();
    expect(new Set(run).size).toBeGreaterThan(1);
  });

  it('drops about 1 win in 6', () => {
    let drops = 0;
    const tries = 6000;
    for (let i = 0; i < tries; i += 1) if (storyDrop(i * 7919, i % 12)) drops += 1;
    expect(drops / tries).toBeGreaterThan(1 / DROP_CHANCE - 0.03);
    expect(drops / tries).toBeLessThan(1 / DROP_CHANCE + 0.03);
  });
});

describe('Tower drop weighting', () => {
  it('Tower 2 favours Slow Motion 2 to 1; the drop chance and other Towers are unchanged', () => {
    const count = (tower?: number) => {
      const seen: Record<string, number> = {};
      let drops = 0;
      for (let i = 0; i < 30000; i += 1) {
        const id = storyDrop(i * 7919, i % 12, tower);
        if (id) { drops += 1; seen[id] = (seen[id] ?? 0) + 1; }
      }
      return { seen, drops };
    };
    const plain = count();
    const t2 = count(2);
    expect(count(1)).toEqual(plain);
    expect(t2.drops).toBe(plain.drops);
    const share = (c: { seen: Record<string, number>; drops: number }) => (c.seen['trinket:slow_motion'] ?? 0) / c.drops;
    const n = DROP_POOL.length;
    expect(share(plain)).toBeCloseTo(1 / n, 1);
    expect(share(t2)).toBeGreaterThan(1.6 / (n + 1));
    expect(share(t2)).toBeLessThan(2.4 / (n + 1));
  });
});

describe('duplicate Trinkets (section 1.3)', () => {
  // The first win in a 40-match run that drops something.
  const seed = 1234;
  const match = Array.from({ length: 40 }, (_, m) => m).find(m => storyDrop(seed, m) !== null)!;
  const trinket = storyDrop(seed, match)!;
  const card = getItem(trinket)!.card!;
  const NOW = '2026-12-03T10:00:00.000Z';

  it('a first find is not a duplicate', () => {
    expect(duplicateDrop(emptyProgression(), seed, match, NOW)).toBeNull();
  });

  it('a Trinket found again gives its card 5 Mastery XP, once per drop', () => {
    const save = { ...emptyProgression(), found: { [trinket]: NOW } };
    const update = duplicateDrop(save, seed, match, NOW)!;
    expect(update.gained).toEqual({ [card]: MASTERY_XP.duplicate });
    expect(update.save.cards[card].xp).toBe(5);
    expect(update.save.recentGames).toContain(dropKey(seed, match));
    const again = duplicateDrop({ ...save, mastery: update.save }, seed, match, NOW)!;
    expect(again.save).toBe(update.save);
    expect(again.gained).toEqual({});
  });

  it('keeps to the daily cap', () => {
    const save = { ...emptyProgression(), found: { [trinket]: NOW } };
    save.mastery = { ...save.mastery, cards: { [card]: { xp: 40, day: NOW.slice(0, 10), dayXp: MASTERY_XP.perDay - 2 } } };
    expect(duplicateDrop(save, seed, match, NOW)!.gained).toEqual({ [card]: 2 });
  });

  it('a win that drops nothing gives nothing', () => {
    const none = Array.from({ length: 40 }, (_, m) => m).find(m => storyDrop(seed, m) === null)!;
    expect(duplicateDrop({ ...emptyProgression(), found: { [trinket]: NOW } }, seed, none, NOW)).toBeNull();
  });
});
