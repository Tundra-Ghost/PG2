import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS } from '../gameCoreLite';
import { LONGEST_CARD_IDS } from './devLongCards';

const name = (id: string) => ALL_MODIFIERS.find(card => card.id === id)!.name;
const longestWord = (text: string) => Math.max(...text.split(/[\s-]+/).map(word => word.length));

describe('worst-case map cards (dev)', () => {
  it('are built cards with the longest words of any built card', () => {
    expect(LONGEST_CARD_IDS).toHaveLength(3);
    const built = ALL_MODIFIERS.filter(card => card.prototypeRules);
    const longest = Math.max(...built.map(card => longestWord(card.name)));
    expect(longestWord(name(LONGEST_CARD_IDS[0]))).toBe(longest);
    for (const id of LONGEST_CARD_IDS) expect(built.some(card => card.id === id)).toBe(true);
    // Names change: the worst case follows them. Today it starts with "Recalculating…".
    expect(LONGEST_CARD_IDS.map(name)[0]).toMatch(/\S{13,}/);
  });
});
