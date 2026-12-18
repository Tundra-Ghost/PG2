import { it, expect } from 'vitest';
import { evolutions, mutations, traits } from './lore';
import { rehearse } from './rehearsal';
import { moves } from './battle';
import type { Kind } from './types';

for (const [kind, opts] of Object.entries(evolutions))
  for (const evo of opts) {
    for (const mutation of [undefined, ...mutations[evo]]) {
      const id = mutation ?? evo;
      it.each([true, false])(
        'demonstrates ' + traits[id][0] + ' with a legal move and its combat cue, material %s',
        (campaign) => {
          const p = { id: 'crew', kind: kind as Kind, evo, mutation, xp: 18 };
          const before = JSON.stringify(p);
          const { board, from, to, frames } = rehearse(p, campaign);
          expect(JSON.stringify(p)).toBe(before);
          expect(moves(board, from)).toContain(to);
          expect(
            [board, ...frames].flatMap((b) => b.fx.map((f) => f.cue)),
            frames.map((f) => f.log.join(' | ')).join(' • '),
          ).toContain(id);
          for (const b of [board, ...frames])
            expect(new Set(b.units.map((u) => u.at)).size).toBe(b.units.length);
        },
      );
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

it('shows campaign impact numbers and wounded targets in the Flock demonstrations', () => {
  const pair = (kind: Kind, evo: string, mutation?: string) =>
    rehearse({ kind, id: 'p1', evo, mutation, xp: 18 }, true);
  const copy = pair('pawn', 'mimic');
  expect(copy.board.units.find((u) => u.at === copy.to)).toMatchObject({ hp: 3, maxHp: 5 });
  expect(copy.frames[0].units.find((u) => u.id === 'student')).toMatchObject({ movement: 'rook', hp: 1 });
  const stomp = pair('knight', 'stampede', 'trample');
  expect(stomp.frames[0].fx.find((f) => f.at === stomp.to - 1 && f.type === 'strike')?.impact).toBe(3);
  expect(pair('knight', 'stampede', 'hoard').frames[0]).toMatchObject({ kills: 3, earned: 12 });
  expect(pair('knight', 'berserker', 'hide').board.units[1].hp).toBe(4);
  expect(pair('pawn', 'bomb', 'shrapnel').frames[1].kills).toBe(3);
});
