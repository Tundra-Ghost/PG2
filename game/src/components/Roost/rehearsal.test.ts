import { it, expect } from 'vitest';
import { evolutions, mutations, traits } from './lore';
import { rehearse } from './rehearsal';
import { moves } from './battle';
import type { Kind } from './types';

for (const [kind, opts] of Object.entries(evolutions))
  for (const evo of opts) {
    for (const mutation of [undefined, ...mutations[evo]]) {
      const id = mutation ?? evo;
      it('demonstrates ' + traits[id][0] + ' with a legal move and its combat cue', () => {
        const p = { id: 'crew', kind: kind as Kind, evo, mutation, xp: 18 };
        const before = JSON.stringify(p);
        const { board, from, to, frames } = rehearse(p);
        expect(JSON.stringify(p)).toBe(before);
        expect(moves(board, from)).toContain(to);
        expect(
          [board, ...frames].flatMap((b) => b.fx.map((f) => f.cue)),
          frames.map((f) => f.log.join(' | ')).join(' • '),
        ).toContain(id);
        for (const b of [board, ...frames])
          expect(new Set(b.units.map((u) => u.at)).size).toBe(b.units.length);
      });
    }
  }

it('shows the real cost of a sacrifice and the trade-off between powder and cold fire', () => {
  function result(mutation?: string) {
    return rehearse({ kind: 'pawn', id: 'p1', evo: 'bomb', mutation, xp: 15 }).frames[1];
  }
  expect(result().casualties).toHaveLength(2);
  expect(result().kills).toBe(1);
  expect(result('fireproof').casualties).toEqual(['student']);
  expect(result('shrapnel').kills).toBe(3);
});
it('represents upgraded and unmodified pieces with distinct portraits', async () => {
  const { models, modelPosition, rows, columns } = await import('./pieceAtlas');
  expect(models).toHaveLength(54);
  expect(rows * columns).toBe(54);
  expect(new Set(models.map(modelPosition)).size).toBe(54);
});
