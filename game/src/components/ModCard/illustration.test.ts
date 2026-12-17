import { expect, it } from 'vitest';
import { MODIFIER_IDS } from '../../gameCoreLite';
import { illustration } from './illustration';

it('has a distinct painting for every modifier, separate from the fallback', () => {
  const paintings = new Set([JSON.stringify(illustration('other'))]);
  for (const id of Object.values(MODIFIER_IDS)) {
    const art = illustration(id);
    const key = JSON.stringify(art);
    expect(paintings.has(key), id).toBe(false);
    paintings.add(key);
    for (const value of String(art.backgroundPosition).split(' ')) {
      expect(parseFloat(value)).toBeGreaterThanOrEqual(0);
      expect(parseFloat(value)).toBeLessThanOrEqual(100);
    }
  }
});
