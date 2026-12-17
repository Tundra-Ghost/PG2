import { describe, expect, it } from 'vitest';
import { type Beam, empty, hint, place, readBeam } from './balance';
import { type Curio, lots, nextMissing, stock } from './stock';

function* orders(left: Curio[]): Generator<Curio[]> {
  if (!left.length) yield [];
  for (const choice of left) {
    for (const rest of orders(left.filter((id) => id !== choice))) yield [choice, ...rest];
  }
}
describe('the pawnbroker’s balance', () => {
  it('puts the six distinct hallmarks on one trail from any starting page', () => {
    expect(new Set(lots.map((id) => stock[id].weight)).size).toEqual(6);
    for (const origin of lots) {
      const seen = new Set<Curio>();
      let next: Curio | undefined = origin;
      while (next) {
        expect(seen.has(next)).toBe(false);
        seen.add(next);
        next = nextMissing(next, seen);
      }
      expect(seen.size).toBe(6);
    }
  });
  it('swaps occupied hooks without moving the previous turn or losing a weight', () => {
    const first = place(empty, 'mirror', 0);
    const second = place(first, 'sand', 5);
    const swapped = place(second, 'mirror', 5);
    expect(swapped).toEqual(['sand', null, null, null, null, 'mirror']);
    expect(readBeam(second)).toEqual({ left: 9, right: 3, open: false });
    expect(readBeam(swapped)).toEqual({ left: 3, right: 9, open: false });
    expect(place(first, 'mirror', 0)).toBe(first);
    expect(readBeam(empty).open).toBe(false);
    expect(readBeam(place(first, 'die', 3))).toEqual({ left: 9, right: 9, open: false });
  });
  it('has eight fair solutions and a short hint path from every complete arrangement', () => {
    let solved = 0;
    for (const row of orders(lots)) {
      if (readBeam(row).open) solved++;
      let state: Beam = row;
      for (let n = 0; n < 6 && !readBeam(state).open; n++) {
        const move = hint(state)!;
        state = place(state, move.id, move.index);
      }
      expect(readBeam(state).open).toBe(true);
    }
    expect(solved).toBe(8);
    let state = empty;
    for (let i = 0; i < 6; i++) {
      const move = hint(state)!;
      state = place(state, move.id, move.index);
    }
    expect(hint(state)).toBeUndefined();
    expect(readBeam(state).open).toBe(true);
  });
});
