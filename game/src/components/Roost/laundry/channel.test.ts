import { describe, expect, it } from 'vitest';
import { cells, crossings, incoming, lanes, moves, openGate, play, square, type Tide } from './channel';
import { closing, guide } from './lifeline';
import { shifts } from './ledger';
import { shiftBook } from './shifts';
import { playMove, present, rewind, seek } from './reel';

const start = (index = 0) => openGate(shiftBook()[index]);
function solve(t: Tide, budget = 500) {
  const plan = guide(t, 0, budget);
  for (;;) {
    const step = plan.next();
    if (step.done) return step.value;
  }
}

function verify(t: Tide) {
  const places = [...t.helpers, ...t.coats].map((h) => h.at).concat(t.rags);
  expect(places.every((at) => at >= 0 && at < cells)).toBe(true);
  expect(new Set(places).size).toBe(places.length);
  expect(new Set([...t.coats, ...t.waiting].map((c) => c.id)).size + t.rescued).toBe(t.total);
  expect(t.waiting.every((c) => c.at >= 0 && c.at < 6)).toBe(true);
}

describe('The sluice', () => {
  it('uses real lines with a hard stop on the first coat or helper, no wraparound', () => {
    const t = start();
    expect(square(0)).toBe('a6');
    expect(square(35)).toBe('f1');
    expect(lanes(t, 31).sort()).toEqual([19, 25, 30, 32, 33, 34, 35]);
    expect(play(t, { from: 31, to: 1 })).toBeUndefined();
    expect(play(t, { from: 19, to: 25 })).toBeUndefined();
    expect(lanes({ ...t, rags: [25] }, 31)).not.toContain(19);
    const mixed = start(1);
    expect(lanes(mixed, 33)).toEqual(expect.arrayContaining([26, 19, 28, 23]));
    const knight = openGate(shiftBook('knight')[3]);
    expect(lanes(knight, 30).sort()).toEqual([19, 26]);
  });
  it('uses this turn’s steam for a direct rescue and a second bird on the tide', () => {
    const t = start();
    t.coats[1].at = 13;
    t.currents = [t.steam, [1]];
    const p = play(t, { from: 31, to: 19 })!;
    expect(p.wash).toEqual([19]);
    expect(p.catch).toEqual([19]);
    expect(p.swept).toEqual([]);
    expect(p.next.rescued).toBe(2);
    expect(p.next.steam).toEqual([1]);
    expect(p.next.clean).toBe(true);
    verify(p.next);
  });
  it('postpones a dry capture, queues competing inlets, and washes away the rag next turn', () => {
    const t = start();
    t.steam = [];
    t.total++;
    t.waiting = [{ id: 'visitor', at: 1, due: 1, ink: 0 }];
    expect(incoming(t)).toEqual(t.waiting);
    const p = play(t, { from: 31, to: 19 })!;
    expect(p.dry).toBe(true);
    expect(p.next.clean).toBe(false);
    expect(p.next.coats.find((c) => c.id === 'p0')).toMatchObject({ ink: 1, at: 1 });
    expect(p.next.waiting).toEqual(t.waiting);
    expect(p.next.rags).toEqual([31]);
    expect(lanes(p.next, 19)).not.toContain(31);
    const again = play(p.next, { from: 19, to: 20 })!;
    expect(again.next.rags).toEqual([]);
    expect(again.next.waiting).toEqual([]);
    expect(again.next.coats.find((c) => c.id === 'visitor')?.at).toBe(1);
    verify(again.next);
  });
  it('distinguishes a missed rescue at the edge from being carried away on dry land', () => {
    const t = start();
    t.coats[0].at = 30;
    const fall = play(t, { from: 31, to: 35 })!;
    expect(fall.next.end).toBe('spill');
    expect(fall.spill).toEqual([30]);
    expect(moves(fall.next)).toEqual([]);
    const k = start();
    k.coats[0].at = 24;
    const loss = play(k, { from: 31, to: 30 })!;
    expect(loss.swept[0].kind).toBe('rook');
    expect(loss.next.end).toBe('swept');
  });
  it('supports exact undo, redo, and a new branch without replaying a stale outcome', () => {
    const t = start();
    const one = playMove(rewind(t), { from: 31, to: 19 });
    const two = playMove(one, { from: 19, to: 20 });
    const back = seek(two, 1);
    expect(present(back)).toEqual(present(one));
    expect(present(seek(back, 2))).toEqual(present(two));
    expect(playMove(back, { from: 31, to: 30 })).toBe(back);
    const alt = playMove(back, { from: 19, to: 18 });
    expect(present(alt)).not.toEqual(present(two));
    expect(alt.record).toHaveLength(2);
    expect(present(seek(alt, 0))).toEqual(start());
  });
  it('never offers a move as a solution when the search stopped early', () => {
    const t = start(5);
    const proof = solve(t, 1);
    expect(proof.complete).toBe(false);
    expect(proof.route).toEqual([]);
    expect(proof.spent).toBe(1);
    expect(closing(start(), 31)).toBe(0);
  });
  for (const mate of ['knight', 'bishop'] as const) {
    it('can finish all shifts with every helper intact and no dry captures · ' + mate, () => {
      const book = shiftBook(mate);
      expect(book.length).toBe(shifts);
      for (const shift of book) {
        let t = openGate(shift);
        const original = JSON.stringify(t);
        const result = solve(t);
        expect(result.complete, shift.name).toBe(true);
        expect(JSON.stringify(t)).toBe(original);
        for (const move of result.route) {
          verify(t);
          const predicted = crossings(t, move.from).find((p) => p.step.to === move.to);
          const played = play(t, move)!;
          expect(played).toEqual(predicted);
          t = played.next;
        }
        verify(t);
        expect(t.end).toBe('done');
        expect(t.clean).toBe(true);
        expect(t.rescued).toBe(t.total);
        expect(t.waiting.length + t.coats.length).toBe(0);
      }
    });
  }
});
