import { describe, expect, it } from 'vitest';
import { BOON_IDS, HOUSE_RULE_IDS, NAPKIN_IDS } from '@pigeon-chess/game-core';
import { shopIconKey } from './ModifierIcon';

// Every Boon, Napkin and House Rule has its own icon (story-run-shop.md section 6).
const files = new Set(Object.keys(import.meta.glob('../../assets/modifier-icons/*.svg')).map(f => f.slice(f.lastIndexOf('/') + 1, -4)));

describe('Story shop icons', () => {
  const ids = [...Object.values(BOON_IDS), ...Object.values(NAPKIN_IDS), ...Object.values(HOUSE_RULE_IDS)];
  it.each(ids)('%s has an icon', id => {
    expect(files.has(shopIconKey(id))).toBe(true);
  });
  it('has the plain napkin', () => {
    expect(files.has('napkin')).toBe(true);
  });
});
