import { describe, expect, it } from 'vitest';
import { COLLECTION, DEFAULT_ITEM_IDS, SKIN_ITEM_IDS, getItem, tabOf, validateCatalog, type CollectionItem } from './catalog';

describe('collection catalog', () => {
  it('is sound: unique ids, every item has a source and hint', () => {
    expect(validateCatalog()).toEqual([]);
  });

  it('has every existing skin id', () => {
    for (const id of SKIN_ITEM_IDS) expect(getItem(id), id).toBeDefined();
  });

  it('gives every player the existing skins from the start', () => {
    for (const id of SKIN_ITEM_IDS) expect(DEFAULT_ITEM_IDS).toContain(id);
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
