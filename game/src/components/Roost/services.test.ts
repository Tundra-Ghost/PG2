import { describe, expect, it } from 'vitest';
import { buy, deals, enter, fresh, route, type Run, type Card } from './campaign';
import { reviewOffer } from './aftermathView';
import { cursed } from './lore';

function visit(kind: string, legacy = false) {
  for (let seed = 1; seed < 100; seed++) {
    const r = fresh('campaign', 0, 0, seed);
    if (legacy) delete r.winter!.servicesVersion;
    const step = route(r).findIndex((row) => row[0].kind === kind);
    if (step !== -1) return enter({ ...r, step, crumbs: 500 });
  }
  throw Error('Missing ' + kind);
}
function veterans(r: Run): Run {
  return {
    ...r,
    life: 6,
    hand: ['heal', 'time', 'heal', 'heal', 'heal'],
    squad: Array.from({ length: 10 }, (_, i) => ({ kind: i ? 'pawn' : 'king', xp: 14, id: 'p' + i })),
  };
}
describe('Winter service rotation', () => {
  it('gives all five services by chapter three, keeps the letters and 5 paid stores per campaign', () => {
    for (let seed = 0; seed < 120; seed++) {
      const base = fresh('campaign', 0, 0, seed);
      const visits: string[] = [];
      for (let chapter = 0; chapter < 6; chapter++) {
        const r = { ...base, chapter, winter: { ...base.winter!, route: [0, 1, 2, 3, 4, 5] } };
        const old = { ...r, winter: { ...r.winter, servicesVersion: undefined } };
        const now = route(r),
          previous = route(old);
        expect(now[6][0].kind).toBe('statue');
        for (const step of [2, 6, 10]) expect(now[step][1]).toEqual(previous[step][1]);
        const pair = [now[2][0].kind, now[10][0].kind];
        expect(pair.some((x) => visits.slice(-2).includes(x))).toBe(false);
        if (chapter === 0 || chapter === 5)
          expect(pair.some((x) => ['bakery', 'market'].includes(x))).toBe(true);
        visits.push(...pair);
      }
      expect(new Set(visits.slice(0, 6)).size).toBe(5);
      expect(visits.filter((x) => ['market', 'bakery'].includes(x)).length).toBe(5);
    }
  });
  it('limits free curses without consuming ordinary slots, even after a reload', () => {
    const first = visit('market');
    const id = deals(first, 'p1').find((d) => d.title.startsWith('Cursed'))!.id;
    const saved: Run = JSON.parse(JSON.stringify(buy(first, 'p1', id)));
    for (const curse of cursed) expect(buy(saved, 'p1', curse)).toBe(saved);
    expect(deals(saved, 'p1').some((x) => x.cost === 60)).toBe(true);
  });
  it('keeps legacy market options on a saved visit after one curse', () => {
    const r = visit('market', true);
    const id = deals(r, 'p1').find((d) => d.title.startsWith('Cursed'))!.id;
    const saved: Run = JSON.parse(JSON.stringify(buy(r, 'p1', id)));
    expect(deals(saved, 'p1').some((d) => d.title.startsWith('Cursed') && d.id !== id)).toBe(true);
  });
  it('keeps the hospital when injured and substitutes a genuine exchange only when XP no longer helps', () => {
    const r: Run = { ...veterans(fresh('campaign')), phase: 'loot', wins: 2 };
    const hands: Card[][] = [
      ['heal', 'time', 'heal', 'heal', 'heal'],
      ['heal', 'time', 'time', 'time', 'blast'],
      ['blast', 'blast', 'blast', 'blast', 'blast'],
    ];
    for (const hand of hands) {
      const full = { ...r, hand };
      const offers = deals(full, 'p1');
      const shift = offers.find((o) => o.id === 'swap')!;
      expect(shift).toBeDefined();
      expect(reviewOffer(full, shift).type).toBe('Card exchange');
      const accepted = buy(full, 'p1', 'swap');
      expect(accepted.hand).toHaveLength(5);
      expect(accepted.hand).not.toEqual(hand);
      expect(accepted.crumbs).toBe(full.crumbs);
    }
    for (const early of [
      { ...r, injured: ['p1'] },
      { ...r, squad: r.squad.map((u) => ({ ...u, xp: 5 })) },
      { ...r, winter: { ...r.winter!, servicesVersion: undefined } },
    ]) {
      expect(deals(early, 'p1').some((x) => x.id === 'supply')).toBe(true);
    }
  });
  it('sells only a spare instead of undoing the previous swap in a close hand', () => {
    const r: Run = {
      ...veterans(fresh('campaign')),
      phase: 'loot',
      wins: 2,
      hand: ['time', 'heal', 'time', 'heal', 'heal'],
    };
    const shift = deals(r, 'p1').find((d) => d.id === 'swap')!;
    const review = reviewOffer(r, shift);
    expect(review.type).toBe('Card sale');
    expect(review.details.join(' ')).toContain('Aegis · 3 → 2');
    expect(review.details.join(' ')).not.toContain('stays full');
    const accepted = buy(r, 'p1', 'swap');
    expect(accepted.hand).toHaveLength(4);
    expect(accepted.hand.filter((id) => id === 'time')).toHaveLength(2);
    expect(accepted.crumbs).toBe(r.crumbs + 12);
    expect(r.hand).toHaveLength(5);
  });
  it('offers veterans a useful trade at a healthy nest and shows the post-purchase courier reserve', () => {
    const r = veterans(visit('nest'));
    const swap = deals(r, 'p2').find((d) => d.id === 'swap')!;
    expect(reviewOffer(r, swap).details.join(' ')).toContain('Bell courier');
    const bought = buy(r, 'p2', 'swap');
    expect(bought.hand).toContain('blast');
    expect(buy(bought, 'p2', 'swap')).toBe(bought);
    expect(deals(bought, 'p2').some((o) => o.id === 'rest')).toBe(false);
  });
});
