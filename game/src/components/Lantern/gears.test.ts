import { it, expect } from 'vitest';
import { aligned, guide, startPosition, turn, wheels, type Wheels } from './gears';

it('starts every plate jumbled, with a short route to the screen', () => {
  const lengths = [4, 5, 6, 7, 8, 8, 5, 7, 3, 6];
  lengths.forEach((moves, id) => {
    let face = startPosition(id);
    expect(face.every((x) => x % 8)).toBe(true);
    for (let n = moves; n > 0; n--) {
      const next = guide(id, face)!;
      expect(next.distance).toEqual(n);
      face = turn(id, face, next.step);
    }
    expect(aligned(face)).toBe(true);
  });
});
it('lets each reachable face be undone or guided strictly closer, even across a full turn', () => {
  const coverage: number[] = [];
  for (let id = 0; id < 10; id++) {
    let count = 0;
    for (let i = 0; i < 512; i++) {
      const f: Wheels = [(i & 7) - 16, ((i >> 3) & 7) + 40, (i >> 6) - 8];
      const hint = guide(id, f);
      if (!hint && !aligned(f)) continue;
      count++;
      if (hint) {
        const after = turn(id, f, hint.step);
        if ((guide(id, after)?.distance ?? 0) !== hint.distance - 1) throw Error('Bad hint');
      }
      for (const wheel of wheels) {
        const after = turn(id, f, { wheel, by: 1 });
        const reverse = turn(id, after, { wheel, by: -1 });
        if (!guide(id, after) && !aligned(after)) throw Error('Dead end');
        if (reverse.some((n, i) => n !== f[i])) throw Error('Undo mismatch');
      }
    }
    coverage.push(count);
  }
  expect(coverage).toEqual([...Array(9).fill(512), 256]);
});
