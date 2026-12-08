import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, RANKED_BANNED, type ModifierCard } from '@pigeon-chess/game-core';
import { cantAfford, masteryFor, rankedDraftCards, rankedOutNote, searchHitsRankedOut, removalBreaksBudget, visibleDraftCards, readDraftSort, recentCardIds, sortDraftCards, writeDraftSort, DEFAULT_SORT } from './draftSort';

const card = (id: string, name: string, cost: number, category: string, tier: string) =>
  ({ id, name, cost, category, tier }) as unknown as ModifierCard;

const cards = [
  card('a', 'Lava', 3, 'A', 'B'),
  card('b', 'Curse', -2, 'B', 'A'),
  card('c', 'Blink', 1, 'C', 'S'),
  card('d', 'Fog', 3, 'D', 'S'),
];
const ctx = { favorites: ['d'], mastery: { c: 4, a: 1 }, recent: ['a', 'd'] };
const ids = (list: ModifierCard[]) => list.map(c => c.id);

describe('sortDraftCards', () => {
  it('sorts by cost both ways, ties in bible order', () => {
    expect(ids(sortDraftCards(cards, 'cost-asc', ctx))).toEqual(['b', 'c', 'a', 'd']);
    expect(ids(sortDraftCards(cards, 'cost-desc', ctx))).toEqual(['a', 'd', 'c', 'b']);
  });

  it('sorts by name, category and tier', () => {
    expect(ids(sortDraftCards(cards, 'name', ctx))).toEqual(['c', 'b', 'd', 'a']);
    expect(ids(sortDraftCards([...cards].reverse(), 'category', ctx))).toEqual(['a', 'b', 'c', 'd']);
    expect(ids(sortDraftCards(cards, 'tier', ctx))).toEqual(['c', 'd', 'b', 'a']);
  });

  it('puts favorites, high Mastery and recent cards first', () => {
    expect(ids(sortDraftCards(cards, 'favorites', ctx))).toEqual(['d', 'a', 'b', 'c']);
    expect(ids(sortDraftCards(cards, 'mastery', ctx))).toEqual(['c', 'a', 'b', 'd']);
    expect(ids(sortDraftCards(cards, 'recent', ctx))).toEqual(['a', 'd', 'b', 'c']);
  });
});

describe('recentCardIds', () => {
  it('lists cards from the newest match back, once each', () => {
    expect(recentCardIds([{ draftedModifierIds: ['x', 'y'] }, { draftedModifierIds: ['y', 'z'] }])).toEqual(['x', 'y', 'z']);
  });
});

describe('cantAfford', () => {
  it('is true only for a cost above the points left', () => {
    expect(cantAfford(cards[0], 2)).toBe(true);
    expect(cantAfford(cards[0], 3)).toBe(false);
    expect(cantAfford(cards[1], -1)).toBe(false);
  });
});

describe('the saved sort', () => {
  const memory = () => {
    const data: Record<string, string> = {};
    return { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
  };

  it('is kept per player', () => {
    const store = memory();
    writeDraftSort('ana', 'name', store);
    writeDraftSort(null, 'cost-desc', store);
    expect(readDraftSort('ana', store)).toBe('name');
    expect(readDraftSort(null, store)).toBe('cost-desc');
    expect(readDraftSort('ben', store)).toBe(DEFAULT_SORT);
  });

  it('falls back to the default on bad data', () => {
    const store = memory();
    store.setItem('pg2-draft-sort', '{"":"sideways"}');
    expect(readDraftSort(null, store)).toBe(DEFAULT_SORT);
    store.setItem('pg2-draft-sort', 'not json');
    expect(readDraftSort(null, store)).toBe(DEFAULT_SORT);
  });
});

describe('visibleDraftCards', () => {
  it('hides cards over the points left and counts them', () => {
    const { cards: shown, hidden } = visibleDraftCards(cards, { picked: [], remaining: 2, hide: true });
    expect(ids(shown)).toEqual(['b', 'c']);
    expect(hidden).toBe(2);
  });

  it('never hides a card this side picked', () => {
    expect(ids(visibleDraftCards(cards, { picked: ['a'], remaining: 0, hide: true }).cards)).toEqual(['a', 'b']);
  });

  it('shows everything when the filter is off', () => {
    expect(visibleDraftCards(cards, { picked: [], remaining: -5, hide: false })).toEqual({ cards, hidden: 0 });
  });

  it('brings cards back as points free up', () => {
    expect(visibleDraftCards(cards, { picked: [], remaining: 3, hide: true }).hidden).toBe(0);
  });
});

describe('masteryFor', () => {
  const saved = { owner: 'ana', save: { mastery: { cards: { a: { xp: 50 } } } } };
  const level = (xp: number) => Math.floor(xp / 10);

  it('reads the save when it is this player\'s', () => {
    expect(masteryFor(saved, 'ana', level)).toEqual({ a: 5 });
  });

  it('ignores another player\'s save', () => {
    expect(masteryFor(saved, 'ben', level)).toEqual({});
    expect(masteryFor(saved, null, level)).toEqual({});
    expect(masteryFor(null, 'ana', level)).toEqual({});
  });
});

describe('removalBreaksBudget', () => {
  it('blocks taking back a curse that pays for the rest', () => {
    // Lava 3 + Fog 3 + Curse -2 = 4; without the curse 6, over a budget of 5.
    const picks = [cards[0], cards[3], cards[1]];
    expect(removalBreaksBudget(picks, 'b', 5)).toBe(true);
    expect(removalBreaksBudget(picks, 'b', 8)).toBe(false);
  });

  it('never blocks taking back a card that costs points', () => {
    expect(removalBreaksBudget([cards[0], cards[1]], 'a', 0)).toBe(false);
  });
});

describe('Ranked draft grid', () => {
  const all = ALL_MODIFIERS;
  const implemented = new Set(all.map(c => c.id));

  it('hides every card Ranked keeps out', () => {
    const shown = rankedDraftCards(all, { banned: RANKED_BANNED, held: [] }).map(c => c.id);
    for (const id of RANKED_BANNED) expect(shown).not.toContain(id);
    expect(shown).toHaveLength(all.length - RANKED_BANNED.length);
  });

  it('keeps a banned card either side already holds', () => {
    const [held] = RANKED_BANNED;
    expect(rankedDraftCards(all, { banned: RANKED_BANNED, held: [held] }).map(c => c.id)).toContain(held);
  });

  it('says how many cards are not in Ranked, and lists them by name', () => {
    const note = rankedOutNote(all, { banned: RANKED_BANNED, implemented })!;
    expect(note.summary).toBe(`${RANKED_BANNED.length} cards are not in Ranked`);
    expect(note.names).toContain('Bandersnatch Protocol');
    expect(note.names).toHaveLength(RANKED_BANNED.length);
  });

  it('counts only built cards, and says nothing when none are left out', () => {
    expect(rankedOutNote(all, { banned: RANKED_BANNED, implemented: new Set() })).toBeNull();
    const one = rankedOutNote(all, { banned: RANKED_BANNED, implemented: new Set([RANKED_BANNED[0]]) })!;
    expect(one.summary).toBe('1 card is not in Ranked');
  });

  it('leaves held cards out of the line, since they still show', () => {
    const [held] = RANKED_BANNED;
    const note = rankedOutNote(all, { banned: RANKED_BANNED, implemented, held: [held] })!;
    expect(note.names).toHaveLength(RANKED_BANNED.length - 1);
  });

  it('knows when a search only finds cards Ranked keeps out', () => {
    expect(searchHitsRankedOut(all, 'bandersnatch', RANKED_BANNED)).toBe(true);
    expect(searchHitsRankedOut(all, 'floor is lava', RANKED_BANNED)).toBe(false);
    expect(searchHitsRankedOut(all, '  ', RANKED_BANNED)).toBe(false);
  });
});
