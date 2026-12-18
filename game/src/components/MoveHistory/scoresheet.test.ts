import { expect, it } from 'vitest';
import { scoresheet, type LedgerItem } from './scoresheet';

const move = (ply: number, color: 'white' | 'black'): LedgerItem => ({
  key: 'move-' + ply,
  ply,
  color,
  kind: 'move',
});

it('keeps events, offers and chat between the moves they accompanied', () => {
  const rows = scoresheet([
    move(1, 'white'),
    { kind: 'event', key: 'wind' },
    { kind: 'chat', key: 'reply' },
    move(2, 'black'),
    move(3, 'white'),
    move(4, 'black'),
  ]);
  expect(rows.map(r => r.key)).toEqual(['move-1', 'wind', 'reply', 'move-2', 'move-3']);
  expect(rows.map(r => r.number)).toEqual([1, undefined, undefined, 1, 2]);
  expect(rows.at(-1)?.reply?.ply).toBe(4);
});

it('never overwrites a turn when a player takes two moves', () => {
  const rows = scoresheet([move(1, 'white'), move(2, 'white'), move(3, 'black'), move(4, 'black')]);
  expect(rows.map(r => r.entry.ply)).toEqual([1, 2, 4]);
  expect(rows[1].reply?.ply).toBe(3);
});
