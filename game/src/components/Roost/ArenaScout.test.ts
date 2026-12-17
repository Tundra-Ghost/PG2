import { expect, it } from 'vitest';
import { startBattle } from './battle';
import { scout, lesson } from './ArenaScout';

function setup() {
  const b = startBattle({
    goal: 'clear',
    size: 6,
    district: 0,
    hero: 0,
    seed: 45,
    level: 1,
    difficulty: 0,
    elite: false,
    relics: [],
    units: [{ id: 'king', kind: 'king', xp: 0 }],
  });
  b.units = [
    { id: b.leader, kind: 'king', at: 35, xp: 0, hp: 3, maxHp: 3, enemy: false },
    { id: 'a', kind: 'rook', at: 31, xp: 0, hp: 1, maxHp: 1, enemy: false },
    { id: 'b', kind: 'rook', at: 1, xp: 0, hp: 1, maxHp: 1, enemy: true },
  ];
  b.holes = [];
  b.terrain = {};
  b.bread = [];
  b.danger = [];
  return b;
}

it('maps visible threats and preserves hidden identities without changing the board', () => {
  const b = setup(),
    saved = JSON.stringify(b);
  const { forecasts } = scout(b, 31);
  expect(forecasts[25].attackers).toEqual([1]);
  expect(forecasts[25].risk).toContain('rook b6');
  expect(forecasts[30].risk).toBe('');
  expect(forecasts[1].summary).toContain('Take rook');
  expect(JSON.stringify(b)).toBe(saved);
  b.units[2].hidden = true;
  expect(scout(b, 31).forecasts[1].summary).toBe('Masked rival');
  expect(scout(b, 31).forecasts[25].attackers).toEqual([]);
});

it('predicts a blocked strike before moving, including the original landing square', () => {
  const b = setup();
  b.units[2].shield = 1;
  const strike = scout(b, 31).forecasts[1];
  expect(strike.summary).toContain('Break shield');
  expect(strike.summary).toContain('Stay b1');
});

it('distinguishes an immediate collateral death from a possible rival response', () => {
  const b = setup();
  b.charged = true;
  b.units.push({ id: 'bomb', kind: 'pawn', at: 25, hp: 1, maxHp: 1, enemy: true, xp: 0 });
  const blast = scout(b, 31).forecasts[25];
  expect(blast.loss).toBe(true);
  expect(blast.risk).toContain('Lose rook');
  expect(lesson('Exploding pawns hit all neighbours')).toContain('Diagonal');
});

it('warns when moving cover gives a visible rook a line to the king, without leaking a masked attacker', () => {
  const b = setup();
  b.units[2].at = 30;
  const move = scout(b, 31).forecasts[25];
  expect(move.risk).toContain('Exposes king to rook a1');
  expect(move.attackers).toContain(30);
  b.units[2].hidden = true;
  const masked = scout(b, 31).forecasts[25];
  expect(masked.risk).not.toContain('rook');
  expect(masked.attackers).toEqual([]);
  b.units[2].hidden = false;
  b.spec.goal = 'survive';
  expect(scout(b, 31).forecasts[25].risk).not.toContain('Exposes king');
});

it('previews the next Rewind even when the landing square is safe this round', () => {
  const b = setup();
  b.spec.district = 9;
  b.delayed = [30, 25];
  expect(scout(b, 31).forecasts[30].risk).toBe('Rewind next round');
  const together = scout(b, 31).forecasts[25].risk;
  expect(together).toContain('rook b6');
  expect(together).toContain('Rewind next round');
  b.hazard = 'rewind';
  b.danger = [30];
  expect(scout(b, 31).forecasts[30].risk).toBe('Rewind now and next round');
});
