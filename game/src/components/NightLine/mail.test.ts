import { describe, it, expect } from 'vitest';
import { itinerary, initial, hint, punchFare } from './mail';

describe('The porter’s last shift', () => {
  it('leaves exactly one complete route through the transfer table', () => {
    const endings: string[] = [];
    function visit(path: number[]) {
      const { legal, text, done } = itinerary(path);
      if (done) endings.push(text);
      const before = endings.length;
      legal.forEach((to) => visit([...path, to]));
      if (!done && before === endings.length) expect(hint(path)).toBeUndefined();
    }
    visit(initial);
    expect(endings).toEqual(['THIRTEEN']);
  });
  it('teaches the real route, even for square zero, and respects blockers', () => {
    const route = initial.slice();
    expect(itinerary(route).legal).toEqual([11, 19]);
    while (!itinerary(route).done) {
      const to = hint(route);
      expect(itinerary(route).legal).toContain(to);
      route.push(to!);
    }
    expect(route).toEqual([22, 19, 12, 20, 11, 5, 0, 18, 3]);
    expect(itinerary([22, 19, 12, 20, 11, 5, 0]).legal).toContain(18);
    expect(itinerary([22, 11, 5, 0]).legal).not.toContain(18);
  });
  it('fits exactly one four-seat punch, rejecting crooked or duplicate seats', () => {
    const outcomes: number[][] = [];
    for (let n = 0; n < 625; n++) {
      const seats = [125, 25, 5, 1].map((t) => (Math.floor(n / t) % 5) + 1);
      if (punchFare(seats).paid) outcomes.push(seats);
    }
    expect(outcomes).toEqual([[1, 3, 4, 5]]);
    expect(punchFare([1, 2, 3, 7]).paid).toBe(false);
  });
});
