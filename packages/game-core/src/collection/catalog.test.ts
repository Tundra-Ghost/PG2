import { describe, expect, it } from 'vitest';
import { COLLECTION, DEFAULT_ITEM_IDS, SKIN_ITEM_IDS, getItem, tabOf, validateCatalog, type CollectionItem } from './catalog';

describe('collection catalog', () => {
  it('is sound: unique ids, every item has a source and hint', () => {
    expect(validateCatalog()).toEqual([]);
  });

  it('has every existing skin id', () => {
    for (const id of SKIN_ITEM_IDS) expect(getItem(id), id).toBeDefined();
  });

  it('gives every player the starter skins from the start, and lists every skin', () => {
    const rewards = ['pieces:crayon', 'board:playroom', 'pieces:clockwork', 'pieces:fungal', 'board:glasshouse', 'board:mirror_hall', 'board:sanctum', 'pieces:house_parchment', 'pieces:ink_murmuration', 'board:gilded_gerald', 'board:moonlit_park', 'move:feather_storm'];
    for (const id of SKIN_ITEM_IDS) {
      const item = COLLECTION.find(entry => entry.id === id);
      expect(item, id).toBeTruthy();
      expect(item?.planned, id).toBeFalsy();
      // Single pieces (Gerald's Crown) are earned, never a starter.
      if (!rewards.includes(id) && !id.startsWith('piece:')) expect(DEFAULT_ITEM_IDS).toContain(id);
    }
    for (const id of rewards) expect(DEFAULT_ITEM_IDS).not.toContain(id);
  });

  it('puts each item on a tab', () => {
    for (const item of COLLECTION) expect(tabOf(item)).toBeTruthy();
  });

  it('catches duplicates and missing sources', () => {
    const bad = [
      { id: 'board:x', kind: 'board', name: 'X', flavour: 'x', rarity: 'common', source: { type: 'default', hint: 'h' } },
      { id: 'board:x', kind: 'board', name: 'X', flavour: 'x', rarity: 'common', source: { type: 'nowhere', hint: 'h' } },
    ] as unknown as CollectionItem[];
    const problems = validateCatalog(bad);
    expect(problems.some(p => p.includes('duplicate'))).toBe(true);
    expect(problems.some(p => p.includes('no source'))).toBe(true);
  });
});
