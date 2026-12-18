import { it, expect } from 'vitest';
import {
  blankSeats,
  deal,
  reserve,
  solutions,
  suggest,
  seat,
  weigh,
  weights,
  meets,
  needed,
  type Deal,
  type Seats,
} from './scales';

it('weighs printed points and each gift once, including when both neighbours help', () => {
  expect(weigh([0, 4, 1], 1)).toEqual({
    id: 4,
    total: 12,
    gifts: [
      { id: 0, amount: 2 },
      { id: 4, amount: 2 },
      { id: 1, amount: 3 },
    ],
  });
  expect(weigh([0, null, 1], 1)).toEqual({ id: null, total: 0, gifts: [] });
  expect(weigh([6, 3, 2], 2).total).toBe(13);
  expect(weigh([5, 6, 7], 0).total).toBe(7);
  expect(weigh([7, 6, 5], 2).total).toBe(4);
  expect(weigh([1, 2, 0], 0).total).toBe(3);
});

it('never pays ties to a bidder, and rejects a surplus as well as a deficit in an audit', () => {
  for (const r of [0, 1, 2] as const) {
    expect(meets(r, 4, 5)).toBe(false);
    expect(meets(r, 5, 5)).toBe(r === 2);
    expect(meets(r, 6, 5)).toBe(r !== 2);
    expect(needed(r)).toBe(r === 0 ? 2 : 3);
  }
});

it('swaps and replaces from the same five without duplicates or phantom cards', () => {
  const d = reserve(1);
  const row = [6, 3, 2];
  expect(seat(d, row, 6, 1)).toEqual([3, 6, 2]);
  expect(seat(d, row, 1, 2)).toEqual([6, 3, 1]);
  expect(seat(d, row, 6, 3)).toBe(row);
  expect(seat(d, row, 8, 1)).toBe(row);
  expect(row).toEqual([6, 3, 2]);
});

const rounds = [0, 1, 2] as const;
it('deals reproducible, increasingly narrow hands, including the reserves', () => {
  for (const r of rounds) {
    const seen = new Set();
    for (let seed = -1; seed < 125; seed++) {
      const d = seed === -1 ? reserve(r) : deal(r, seed);
      if (seed >= 0) expect(d).toEqual(deal(r, seed));
      expect(d.hand).toHaveLength(5);
      expect(new Set(d.hand).size).toBe(5);
      expect(new Set(d.bids).size).toBe(3);
      seen.add(d.bids.join());
      const wins = solutions(d);
      expect(wins.length).toBeGreaterThanOrEqual([8, 2, 1][r]);
      expect(wins.length).toBeLessThanOrEqual([24, 6, 1][r]);
      if (r)
        for (const win of wins) {
          expect(win.every((id, i) => meets(r, weights[id].base, d.bids[i]))).toBe(false);
          if (r === 2)
            expect(win.reduce((n, _, i) => n + weigh(win, i).gifts.length, 0)).toBeGreaterThanOrEqual(2);
        }
    }
    expect(seen.size).toBeGreaterThan(55);
  }
});

function solve(d: Deal, start: Seats, wins: number[][]) {
  let row = start;
  for (let count = 0; count < 4; count++) {
    const hint = suggest(d, row);
    if (!hint) return wins.some((line) => line.every((card, i) => row[i] === card));
    const same = (s: Seats) =>
      Math.max(...wins.map((line) => line.filter((card, i) => s[i] === card).length));
    const next = seat(d, row, hint.id, hint.place);
    if (same(next) <= same(row)) return false;
    row = next;
  }
  return false;
}
it('gets from every full order to a win in three hints or fewer, improving each step', () => {
  for (const r of rounds) {
    for (const seed of [0, 492, 12, 49]) {
      const d = deal(r, seed);
      const wins = solutions(d);
      expect(solve(d, blankSeats(), wins)).toBe(true);
      for (const a of d.hand)
        for (const b of d.hand)
          for (const c of d.hand) {
            if (new Set([a, b, c]).size === 3) expect(solve(d, [a, b, c], wins)).toBe(true);
          }
    }
  }
});
