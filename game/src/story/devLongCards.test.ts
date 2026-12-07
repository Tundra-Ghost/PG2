import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_MODIFIERS } from '../gameCoreLite';
import { devLongCards, longestCardIds, setDevLongCards } from './devLongCards';
import { parseDevStoryFlags } from './devStory';

const LONGEST_CARD_IDS = longestCardIds();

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

describe('the :long jump flag (dev)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is read off the end of a jump', () => {
    expect(parseDevStoryFlags('4:9:shop:long')).toEqual({ jump: { tower: 4, to: 9, shop: true }, long: true });
    expect(parseDevStoryFlags('4:9:shop')).toEqual({ jump: { tower: 4, to: 9, shop: true }, long: false });
    expect(parseDevStoryFlags('4:long:9').jump).toBeNull();
  });

  it('turns on for the tab, and a jump without it turns it off', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
    expect(devLongCards()).toBe(false);
    setDevLongCards(parseDevStoryFlags('4:9:shop:long').long);
    expect(devLongCards()).toBe(true);
    setDevLongCards(parseDevStoryFlags('4:9:shop').long);
    expect(devLongCards()).toBe(false);
  });
});
