import { expect, it } from 'vitest';
import { act, startBattle } from './battle';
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

it('previews the one shared Trample blast where the knight finishes, even on a block', () => {
  const b = setup();
  b.spec.relics = ['shock'];
  b.bonus = 1;
  b.units[1] = { ...b.units[1], kind: 'knight', evo: 'stampede', mutation: 'trample' };
  b.units[2] = { ...b.units[2], at: 20, shield: 1 };
  b.units.push({ id: 'guard', kind: 'rook', at: 30, hp: 3, maxHp: 3, enemy: true, xp: 0 });
  const saved = JSON.stringify(b);
  const { forecasts } = scout(b, 31);
  expect(forecasts[20].summary).toContain('Stay b1 · Spend Trample · Hit rivals near b1 for 2');
  expect(forecasts[18].summary).toContain('Spend Trample · Hit rivals near a3 for 2');
  expect(JSON.stringify(b)).toBe(saved);

  const blocked = act(b, 31, 20);
  expect(blocked.fx.filter((f) => f.type === 'boom').map((f) => f.at)).toEqual([31]);
  expect(blocked.units.find((u) => u.id === 'guard')?.hp).toBe(1);
  expect(scout(blocked, 31).forecasts[20].summary).not.toContain('Trample');
  expect(act(blocked, 31, 20).fx.some((f) => f.cue === 'trample')).toBe(false);
});

it('explains a stationary Zealot blast when the shield stops the direct hit', () => {
  const b = setup();
  b.units[1] = { ...b.units[1], kind: 'bishop', evo: 'zealot' };
  b.units[2] = { ...b.units[2], at: 26, shield: 1 };
  const strike = scout(b, 31).forecasts[26];
  expect(strike.summary).toContain('Take rook · Stay b1 · Blast adjacent rivals');
  expect(act(b, 31, 26).deaths?.[0].source).toBe('Zealot at b1');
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
  const repeat = scout(b, 31).forecasts[30];
  expect(repeat.risk).toBe('Rewind now and next round');
  expect(repeat.summary).toContain('Lose rook on a1');
  expect(repeat.loss).toBe(true);
});

it('follows a marked pawn into a lethal diagonal blast before the reply, unless the player can still act', () => {
  const b = setup();
  b.charged = true;
  b.units[0].hp = 1;
  b.units[1].kind = 'pawn';
  b.units[1].at = 22;
  b.danger = [22];
  b.hazard = 'sweep';
  b.warning = 'Broom sweep';
  const before = JSON.stringify(b);
  // King f1 → f2. The broom takes e3 and the pawn takes the king.
  const warning = scout(b, 35).forecasts[29];
  expect(warning.terminal).toBe(true);
  expect(warning.trigger).toBe(22);
  expect(warning.loss).toBe(true);
  expect(warning.risk).toContain('broom');
  expect(warning.risk).toContain('Explosive pawns');
  expect(warning.risk).toContain('king f2');
  expect(JSON.stringify(b)).toBe(before);
  b.bonus = 1;
  expect(scout(b, 35).forecasts[29].loss).toBe(false);
  b.bonus = 0;
  b.units[0].shield = 1;
  const protectedKing = scout(b, 35).forecasts[29];
  expect(protectedKing.terminal).toBe(false);
  expect(protectedKing.risk).toContain('Before reply');
  b.units[0].shield = 0;
  b.spec.goal = 'survive';
  b.units.push({ ...b.units[1], kind: 'rook', id: 'last', at: 34 });
  expect(scout(b, 35).forecasts[29].terminal).toBe(false);
});

it('does not trigger the marked tile after victory, or disclose masked abilities', () => {
  const b = setup();
  b.hazard = 'sweep';
  b.danger = [1, 31];
  expect(scout(b, 31).forecasts[1].loss).toBe(false);
  b.units[2].hidden = true;
  expect(scout(b, 35).forecasts[29].loss).toBe(false);
});

function standoff() {
  const b = setup();
  b.units[0].hp = 1;
  Object.assign(b.units[2], { at: 29, hp: 3, maxHp: 4, boss: true, kind: 'king' });
  b.spec.goal = 'boss';
  b.mark = b.units[2].id;
  return b;
}

it('explains a nonlethal boss strike that leaves the one-hit king behind', () => {
  const b = standoff();
  const hit = scout(b, 35).forecasts[29];
  expect(hit.counter).toEqual('f2 · Boss survives. King stays exposed on f1.');
  expect(hit.risk).toContain('King at 1 HP · In reach of king f2');
  expect(hit.loss).toBe(false);
  expect(hit.terminal).toBeFalsy();
  expect(hit.attackers).toContain(29);
});

it('reserves the counter warning for visible reply windows that risk the fight', () => {
  for (const edit of [
    (b: ReturnType<typeof setup>) => (b.units[0].shield = 1),
    (b: ReturnType<typeof setup>) => (b.units[0].hp = 2),
    (b: ReturnType<typeof setup>) => (b.units[2].hp = 1),
    (b: ReturnType<typeof setup>) => (b.bonus = 1),
    (b: ReturnType<typeof setup>) => (b.spec.goal = 'survive' as const),
    (b: ReturnType<typeof setup>) => (b.units[2].hidden = true),
    (b: ReturnType<typeof setup>) => (b.units[2].kind = 'knight' as const),
  ]) {
    const b = standoff();
    edit(b);
    expect(scout(b, 35).forecasts[29].counter).toBeUndefined();
  }
});

it('shows the shield loss and visible firing lines even when Hex takes another piece', () => {
  const b = setup();
  b.units[0].shield = 1;
  b.units[2].at = 5;
  b.units.push({ ...b.units[2], at: 24, id: 'c' });
  b.hazard = 'hex';
  b.turn = 2;
  b.spec.elite = true;
  b.spec.level = 46;
  b.danger = [31, 29];
  b.warning = 'Double reply · Hex';
  const before = JSON.stringify(b);
  const hit = scout(b, 35).forecasts[29];
  expect(hit.counter).toBe('f2 · Hex · shield lost · 2 threats');
  expect(hit.attackers).toEqual([5, 24]);
  expect(hit.risk).toContain('King f2 · shield lost · 2 threats · Double reply');
  expect(hit.risk).toContain('Lose rook on b1');
  expect(hit.loss).toBe(true);
  expect(hit.terminal).toBe(false);
  expect(JSON.stringify(b)).toEqual(before);
  b.bonus = 1;
  expect(scout(b, 35).forecasts[29].counter).toBeUndefined();
  b.bonus = 0;
  b.units[2].hidden = true;
  expect(scout(b, 35).forecasts[29].counter).toBeUndefined();
});

it('warns when a borrowed piece will revert, including extra actions and concealed targets', () => {
  const b = setup();
  b.spec.hero = 1;
  b.units[1].charmedUntil = b.turn + 1;
  expect(scout(b, 31).forecasts[30].summary).toContain('Charm ends after reply');
  b.bonus = 1;
  expect(scout(b, 31).forecasts[30].summary).toContain('Last turn as ally');
  b.units[2].hidden = true;
  expect(scout(b, 31).forecasts[1].summary).toBe('Masked rival');
  b.units[1].charmedUntil++;
  expect(scout(b, 31).forecasts[30].summary).not.toContain('Last turn as ally');
});
