import { expect, it } from 'vitest';
import { scout } from '../ArenaScout';
import { act, moves } from '../battle';
import { material } from '../material';
import type { Battle } from '../types';
import { etude, etudes, failure, result, solution } from './etudes';

const scores = [
  ['c1c3'],
  ['b4c5', 'c5e3'],
  ['b3d2', 'a1a4'],
  ['c3d4', 'c3b4'],
  ['c1c3', 'c3c4', 'a1e5'],
  ['b5c6', 'c6f6', 'f6f2'],
];

function at(b: Battle, square: string) {
  return (b.h - Number(square[1])) * b.w + square.charCodeAt(0) - 97;
}

function play(b: Battle, move: string) {
  const after = act(b, at(b, move), at(b, move.slice(2)));
  expect(after).not.toBe(b);
  return after;
}

function piece(b: Battle, square: string) {
  return b.units.find((u) => u.at === at(b, square));
}

it('sets six independent single-turn positions with material health and visible pieces', () => {
  expect(etudes).toHaveLength(6);
  for (const [i, score] of scores.entries()) {
    const b = etude(i);
    expect(result(i, b)).toBe('playing');
    expect([5, 6]).toContain(b.w);
    expect(b.h).toBe(b.w);
    expect(b.limit).toBe(1);
    expect(b.bonus + 1).toBe(score.length);
    expect(b.spec).toMatchObject({ goal: 'clear', material: true });
    expect(b.charged).toBe(b.meter >= 50);
    expect(b.objective).toBe(etudes[i].objective);
    expect(b.objective).toContain(score.length + ' move');
    expect(etudes[i].hint).toBeTruthy();
    expect(b.units.find((u) => u.id === b.leader)).toMatchObject({ enemy: false, kind: 'king' });
    expect(new Set(b.units.map((u) => u.at)).size).toBe(b.units.length);
    for (const u of b.units) {
      expect(u.hidden).toBeFalsy();
      expect(u.maxHp).toBe(material[u.kind]);
      expect(u.hp).toBeGreaterThan(0);
      expect(u.hp).toBeLessThanOrEqual(u.maxHp);
      expect(u.at).toBeGreaterThanOrEqual(0);
      expect(u.at).toBeLessThan(b.w * b.h);
    }
    const original = structuredClone(b);
    b.units[0].hp = 0;
    b.spec.units[0].xp++;
    expect(etude(i)).toEqual(original);
  }
});

type Line = [number, number][];

// Independent exhaustive oracle. Try even quiet final moves, derive success
// from the pieces on the board and check the hint at every node of the tree.
it.each(scores.map((score, i) => [etudes[i].title, i, score] as const))(
  '%s has exactly one winning line and a shortest hint from every recoverable position',
  (_, i, score) => {
    const start = etude(i);
    const allies = start.units.filter((u) => !u.enemy);
    function visit(b: Battle): Line[] {
      const intact = allies.every((a) =>
        b.units.some((u) => a.id === u.id && (i !== 2 || u.hp === a.hp)),
      );
      const clear = b.units.every((u) => !u.enemy);
      const won = clear && intact;
      const playing = intact && !clear && b.seq < score.length;
      expect(result(i, b)).toBe(won ? 'won' : playing ? 'playing' : 'lost');
      expect(b.turn).toBe(1);
      if (playing) expect(b.bonus).toBe(score.length - 1 - b.seq);
      const lines: Line[] = won ? [[]] : [];
      if (playing) {
        for (const u of b.units) {
          if (u.enemy) continue;
          for (const to of moves(b, u.at)) {
            const after = act(b, u.at, to);
            if (after.seq !== b.seq + 1) throw Error('Move failed to advance');
            for (const tail of visit(after)) lines.push([[u.at, to], ...tail]);
          }
        }
      }
      const saved = playing && JSON.stringify(b);
      const hint = solution(i, b);
      expect(hint).toEqual(lines.sort((a, c) => a.length - c.length)[0]);
      if (playing) expect(JSON.stringify(b)).toBe(saved);
      return lines;
    }
    const intended = score.map((m) => [at(start, m), at(start, m.slice(2))]);
    expect(visit(start)).toEqual([intended]);
  },
);

it('needs two secondary blasts to finish both 3 HP wings', () => {
  const offCentre = play(etude(0), 'a3b3');
  expect(offCentre.phase).toBe('enemy');
  expect(piece(offCentre, 'a4')?.hp).toBe(1);
  expect(failure(0, offCentre)).toBeTruthy();
  const centre = play(etude(0), 'c1c3');
  expect(centre.kills).toBe(5);
  expect(centre.fx.filter((f) => f.type === 'boom')).toHaveLength(3);
});

it('distinguishes losing a piece from a clean sweep that still costs a wound', () => {
  const rushed = play(etude(2), 'a1a4');
  expect(rushed.phase).toBe('won');
  expect(failure(2, rushed)).toContain('took your knight');
  const clipped = play(play(etude(2), 'b3d4'), 'a1a4');
  expect(clipped.phase).toBe('won');
  expect(clipped.casualties).toEqual([]);
  expect(piece(clipped, 'd4')?.hp).toBe(1);
  expect(failure(2, clipped)).toContain('clipped your knight on d4');
});

it('uses a shield to keep the Zealot on c3 for the first blast', () => {
  const held = play(etude(3), 'c3d4');
  expect(piece(held, 'c3')?.evo).toBe('zealot');
  expect(piece(held, 'd4')).toBeUndefined();
  expect(piece(held, 'b4')?.hp).toBe(1);
  expect(held.fx.find((f) => f.type === 'boom')?.at).toBe(at(held, 'c3'));
});

it('arms pawns at 50% and leaves exactly one rook HP and one bishop strike', () => {
  const armed = play(etude(4), 'c1c3');
  expect(armed.meter).toBe(50);
  expect(armed.charged).toBe(true);
  const blast = play(armed, 'c3c4');
  expect(piece(blast, 'c4')?.hp).toBe(1);
  expect(piece(blast, 'e5')?.hp).toBe(6);
  expect(result(4, play(blast, 'a1e5'))).toBe('won');
});

it('spends both shields before the pawn promotes in the finale', () => {
  const opening = play(etude(5), 'b5c6');
  expect(opening.fx.filter((f) => f.type === 'block')).toHaveLength(2);
  expect(piece(opening, 'c6')).toMatchObject({ kind: 'queen', hp: 9, enemy: false, shield: 0 });
  expect(piece(opening, 'f6')).toMatchObject({ kind: 'queen', hp: 9, enemy: true, shield: 0 });
  expect(failure(5, opening)).toBe('');
});

it('reports the clean-sweep condition in previews without changing normal combat', () => {
  const position = play(etude(2), 'b3d4');
  const from = at(position, 'a1');
  const to = at(position, 'a4');
  const preview = scout(position, from, (after) => failure(2, after)).forecasts[to];
  expect(preview).toMatchObject({ terminal: true, risk: 'Puzzle fails' });
  expect(preview.summary).toContain('clipped your knight on d4');
  expect(scout(position, from).forecasts[to].summary).toContain('Objective met');
});
