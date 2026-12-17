import { describe, it, expect } from 'vitest';
import { fresh, route } from './campaign';
import { itinerary } from './itinerary';
import { goals } from './lore';
import { challenges } from './winter';
import type { Goal } from './types';

const deck = (Object.keys(goals) as Goal[]).filter((g) => g !== 'boss');
const regular = [0, 1, 3, 4, 5, 7, 8, 9, 11];

describe('district itinerary', () => {
  it('can finish from every possible opening and pair of scripted elites', () => {
    // After the opening, shuffled decks can only change search order, not feasibility.
    for (let chapter = 0; chapter < 6; chapter++)
      for (const a of deck)
        for (const b of deck) {
          if (a === b) continue;
          const order = [a, b, ...deck.filter((g) => g !== a && g !== b)];
          const rows = itinerary(chapter, order, deck, deck);
          expect(new Set(rows.map((pair) => pair.slice().sort().join(' '))).size).toBe(9);
          for (const start of [1, 5])
            expect(new Set(rows.slice(start, start + 4).flat())).toEqual(new Set(deck));
        }
  });

  it('leaves two new objectives at every fork, even with a bounty or a gate change', () => {
    for (let seed = 0; seed < 40; seed++)
      for (let chapter = 0; chapter < 6; chapter++) {
        const r = fresh('campaign', 0, 0, seed);
        r.chapter = chapter;
        r.winter!.route[1] = seed % 2 ? 1 : 6;
        r.winter!.route[3] = seed % 3 ? 3 : 7;
        const before = route(r);
        const after = route({ ...r, contracts: 1 });
        expect(after[8][1].fugitive).toBe(true);
        const kinds = regular.map((i) => after[i].map((p) => p.kind));
        expect(regular.map((i) => before[i].map((p) => p.kind))).toEqual(kinds);
        if (!chapter) expect(kinds[0]).toEqual(['hunt', 'heist']);
        for (let i = 1; i < kinds.length; i++) expect(new Set([...kinds[i - 1], ...kinds[i]]).size).toBe(4);
        for (const [i, step] of [3, 9].entries()) {
          const challenge = chapter * 2 + i;
          expect(after[step][1]).toMatchObject({ challenge, elite: true, kind: challenges[challenge].goal });
        }
      }
  });

  it('keeps the exact route for existing saves, including their repeated jobs', () => {
    const r = fresh('campaign', 0, 0, 2);
    delete r.winter!.itineraryVersion;
    const rows = route(r);
    expect(rows[0][1].kind).toBe('heist');
    expect(rows[1].some((s) => s.kind === 'heist')).toBe(true);
    expect(route(JSON.parse(JSON.stringify(r)))).toEqual(rows);
  });
});
