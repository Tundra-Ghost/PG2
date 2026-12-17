import { it, expect } from 'vitest';
import { chessEngine as engine } from '@pigeon-chess/game-core';
import {
  fresh,
  launch,
  goals,
  paths,
  offers,
  claim,
  serialize,
  restore,
  advance,
  interrupt,
  reply,
  lose,
  achieved,
  type Goal,
} from './rush';
it('deals legal partial armies, including mirrored and upgraded starts', () => {
  for (let seed = 1; seed < 15; seed++)
    for (const goal of Object.keys(goals) as Goal[]) {
      const r = launch({ ...fresh(seed), stage: 5, loot: ['queen', 'wing', 'tide'] }, goal);
      expect(r.board.pieces.size).toBeLessThan(32);
      for (const c of ['white', 'black'] as const) expect(engine.isInCheck(r.board, c)).toBe(false);
      const pigeon = [...r.board.pieces.values()].find((p) => p.type === 'pigeon')!;
      expect(engine.getLegalMoves(r.board, pigeon.square)).toContain(
        pigeon.square[0] + (Number(pigeon.square[1]) + 1),
      );
    }
});
it('persists upgrades and deterministic routes across reloads', () => {
  const run = claim(fresh(11), 'clock');
  const r = restore(serialize(run));
  expect(paths(r)).toEqual(paths(run));
  expect(offers(r)).not.toContain('clock');
  expect(launch(r, 'hunt').remaining).toBe(7);
  expect(lose(lose(lose(run))).phase).toBe('failed');
  expect(achieved({ ...run, goal: 'boss', taken: 3, checks: 0 })).toBe(false);
  expect(achieved({ ...run, goal: 'boss', taken: 3, checks: 1 })).toBe(true);
});
it('can capture, interrupt once and finish the raid without a mate', () => {
  const r = launch(fresh(7), 'hunt');
  const knight = [...r.board.pieces.values()].find((p) => p.color === 'white' && p.type === 'knight')!;
  const to = engine.getLegalMoves(r.board, knight.square).find((s) => r.board.pieces.has(s))!;
  const hit = advance(r, { from: knight.square, to, playerColor: 'white' });
  expect(hit.taken).toBe(1);
  expect(reply(restore(serialize(hit))).board.turn).toBe('white');
  const stolen = interrupt(hit);
  expect(stolen.board.turn).toBe('white');
  expect(stolen.burst).toBe(false);
  for (const p of stolen.board.pieces.values())
    if (p.color === 'white') {
      const dst = engine.getLegalMoves(stolen.board, p.square).find((s) => stolen.board.pieces.has(s));
      if (dst) {
        expect(advance(stolen, { from: p.square, to: dst, playerColor: 'white' }).phase).toBe('loot');
        return;
      }
    }
  throw Error('No follow-up capture');
});
