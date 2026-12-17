import { describe, expect, it } from 'vitest';
import type { Fighter, Kind } from '../Roost/types';
import { offer, parts } from './equipment';
import {
  cost,
  forecast,
  fresh,
  legal,
  play,
  pulseCost,
  replay,
  LAST,
  FINAL,
  type Signal,
  type Order,
} from './signal';
import { encode, readTape, rewind, tune } from './storage';

const pass = { type: 'pass' } as const;
const move = (from: number, to: number, pause = false): Order => ({ type: 'move', from, to, pause });
const guard = (at: number, kind: Kind = 'rook'): Fighter => ({
  id: 'g-' + at,
  enemy: false,
  kind,
  at,
  hp: 1,
  maxHp: 1,
  xp: 0,
});
const jammer = (at: number, kind: Kind = 'pawn'): Fighter => ({
  ...guard(at, kind),
  id: 'e-' + at,
  enemy: true,
});
const fight = (...units: Fighter[]): Signal => ({ ...fresh(123), phase: 'fight', units });

describe('Tower defense', () => {
  it('keeps a stable, legal and varied line-up for all three drafts', () => {
    const choices = new Set<string>();
    for (let seed = 0; seed < 128; seed++) {
      const seen = new Set<string>();
      for (let wave = 0; wave < 3; wave++) {
        const list = offer(seed, wave);
        expect(list).toHaveLength(3);
        for (const item of list) {
          choices.add(item);
          seen.add(item);
        }
        expect(offer(seed, wave)).toEqual(list);
      }
      expect(seen.size).toBe(9);
    }
    expect(choices.size).toBe(Object.keys(parts).length);
    expect(play(fresh(0), { type: 'install', part: 'mast' })).toBeUndefined();
    expect(play(fresh(0), pass)).toBeUndefined();
  });

  it('respects guard movement, occupied paths, rank 1 and new movement parts', () => {
    const s = fight(guard(36), guard(31, 'knight'), guard(40, 'bishop'), jammer(15));
    expect(legal(s, 36)).toContain(15);
    expect(legal(s, 36)).not.toContain(8);
    expect(legal(s, 36)).not.toContain(LAST + 1);
    expect(legal(s, 15)).toEqual([]);
    for (const [from, to] of [
      [36, 30],
      [31, 23],
      [40, 33],
    ])
      expect(legal(s, from)).not.toContain(to);
    s.deck = ['mast', 'spring', 'rail'];
    for (const [from, to] of [
      [36, 30],
      [31, 23],
      [40, 33],
    ])
      expect(legal(s, from)).toContain(to);
    expect(play(s, move(40, 43))).toBeUndefined();
  });

  it('locks each reply before the move, even if you capture a blocker', () => {
    const s = fight(guard(36), jammer(1), jammer(8), jammer(3, 'bishop'));
    expect(forecast(s).some(({ from }) => from === 1)).toBe(false);
    const before = structuredClone(s);
    const next = play(s, move(36, 8))!.next;
    expect(s).toEqual(before);
    expect(next.units.find((u) => u.id === 'e-1')?.at).toBe(1);
    expect(next.units.find((u) => u.id === 'g-36')?.at).toBe(8);
    expect(next.kills).toBe(1);
  });

  it('reports the exact attack and shield intercept, with no unannounced retargeting', () => {
    const s = fight(guard(36), jammer(29));
    const lost = play(s, pass)!.next;
    expect(lost.phase).toBe('lost');
    expect(lost.news[1]).toMatchObject({ kind: 'loss', at: 36, from: 29 });
    s.units[0].shield = 1;
    const safe = play(s, pass)!.next;
    expect(safe.phase).toBe('fight');
    expect(safe.news[1]).toMatchObject({ kind: 'block', part: 'cage' });
    expect(safe.units[0].shield).toBe(0);
    expect(safe.units[1].at).toBe(29);
  });

  it('lets only the first ordinary breach use the circuit breaker', () => {
    const s = fight(guard(22), jammer(36), jammer(37));
    s.deck = ['fuse'];
    const next = play(s, pass)!.next;
    expect(next.hp).toBe(2);
    expect(next.news.map((n) => n.kind)).toEqual(['step', 'block', 'jam']);
    expect(next.units).toHaveLength(1);
  });

  it('pays for Pause before bread, including healing, charge cap and free tubes', () => {
    const s = fight(guard(36), jammer(1));
    s.deck = ['loaf', 'valve'];
    s.bread = [22];
    s.hp = 2;
    s.charge = 0;
    expect(cost(s)).toBe(0);
    const paused = play(s, move(36, 22, true))!.next;
    expect(paused).toMatchObject({ beat: 0, hp: 3, charge: 2, loaves: 1, bread: [] });
    expect(cost(paused)).toBe(1);
    expect(play({ ...paused, charge: 0 }, move(22, 1, true))).toBeUndefined();
    expect(play({ ...s, charge: 3 }, move(36, 22))!.next.charge).toBe(3);
  });

  it('chains a single arc without doubling charge, preserving hand-armed Pause on a free loop', () => {
    const s = fight(guard(36), jammer(1), jammer(2), jammer(3), jammer(4));
    s.deck = ['coil', 'delay', 'cell'];
    s.loops = 2;
    const first = play(s, move(36, 1, true))!.next;
    expect(first).toMatchObject({ charge: 2, kills: 2, beat: 0, loops: 1, catches: 1, firstPause: true });
    const last = play(first, move(1, 3))!.next;
    expect(last).toMatchObject({ charge: 3, kills: 4, beat: 0, loops: 0, catches: 2 });
  });

  it('discounts one Echo pulse and holds the queen immune to chaining', () => {
    const boss = { ...jammer(3, 'queen'), boss: true, maxHp: 3, hp: 3 };
    const s = fight(guard(36), jammer(1), jammer(2), boss);
    s.deck = ['echo'];
    expect(pulseCost(s)).toBe(1);
    expect(play(s, { type: 'pulse', to: 3 })).toBeUndefined();
    const next = play(s, { type: 'pulse', to: 1 })!.next;
    expect(next).toMatchObject({ charge: 0, kills: 2, beat: 1, catches: 0 });
    expect(next.units[1]).toMatchObject({ boss: true, hp: 3, at: 10 });
    expect(pulseCost(next)).toBe(2);
  });

  it('loses immediately on a boss breach, even at full health with a breaker', () => {
    const s = fight(guard(5), { ...jammer(36, 'queen'), boss: true, hp: 1, maxHp: 3 });
    s.wave = FINAL;
    s.deck = ['fuse'];
    const lost = play(s, pass)!.next;
    expect(lost).toMatchObject({ phase: 'lost', hp: 0 });
    expect(play(lost, pass)).toBeUndefined();
  });
});

describe('Standalone radio recording', () => {
  const install = (part: Extract<Order, { type: 'install' }>['part']): Order => ({ type: 'install', part });
  const pulse = (to: number): Order => ({ type: 'pulse', to });
  const seed = 917;
  // A full recorded clear, including the previously unlisted call.
  const history: Order[] = [
    install('mast'),
    move(36, 1, true),
    move(1, 3),
    move(31, 22),
    move(3, 4),
    pulse(26),
    move(4, 1),
    install('loaf'),
    move(36, 1, true),
    move(1, 4),
    move(4, 12, true),
    move(31, 22),
    move(12, 5, true),
    move(40, 0, true),
    move(5, 6, true),
    move(6, 20),
    pulse(3),
    move(20, 15),
    move(22, 17),
    move(17, 8),
    move(15, 23),
    install('spare'),
    move(40, 0, true),
    move(31, 22),
    move(33, 12, true),
    move(12, 9, true),
    move(22, 17),
    move(9, 10, true),
    move(36, 1),
    move(1, 2, true),
    move(2, 6),
    move(6, 5),
    move(10, 16),
    move(16, 10, true),
    move(17, 8),
    { type: 'answer' },
    move(40, 0, true),
    move(36, 22),
    move(33, 19, true),
    move(22, 1, true),
    move(1, 4, true),
    move(4, 10),
    move(0, 8),
    move(19, 11),
    move(11, 9),
  ];

  it('requires a lethal guard blow for clear, and never accepts orders afterward', () => {
    let state = fresh(seed);
    let dodges = 0;
    for (const order of history) {
      const prev = state;
      state = play(state, order)!.next;
      if (state.news.some((n) => n.kind === 'boss') && order.type === 'move') {
        dodges++;
        expect(state.units.some((u) => u.at === order.from && !u.enemy)).toBe(true);
        expect(state.units.find((u) => u.boss)!.hp).toBe(3 - dodges);
      }
      if (state.phase === 'clear') expect(prev.units.find((u) => u.boss)?.hp).toBe(1);
    }
    expect(dodges).toBe(2);
    expect(state.phase).toBe('clear');
    expect(replay(seed, history)).toEqual(state);
    expect(replay(seed, [...history, pass])).toBeUndefined();
    expect(play(state, history.at(-1)!)).toBeUndefined();
  });

  it('restores the exact board between input events and rewinds one wave on a retry', () => {
    const saved = { ...tune(undefined, seed), history: history.slice(0, 18) };
    const restored = readTape(encode(saved))!;
    expect(restored.state).toEqual(replay(seed, saved.history));
    expect(rewind(restored).state).toEqual(replay(seed, history.slice(0, 7)));
    const call = rewind({ ...saved, history });
    expect(call.state).toMatchObject({ phase: 'caller', wave: FINAL, deck: ['mast', 'loaf', 'spare'] });
    const retuned = tune({ ...saved, best: 42, clears: 1 }, 11);
    expect(retuned).toMatchObject({ history: [], best: 42, clears: 1, state: fresh(11) });
  });

  it('rejects illegal inputs and oversized records, and ignores injected board/victory flags', () => {
    for (const bad of [
      [null],
      Array(205).fill(pass),
      [{ type: 'answer' }],
      [install('mast'), { ...move(36, 1), pause: 1 }],
      [install('mast'), move(36, 6)],
    ]) {
      expect(readTape(JSON.stringify({ seed, history: bad, best: 0, clears: 0 }))).toBeUndefined();
    }
    expect(readTape('{')).toBeUndefined();
    expect(
      readTape(JSON.stringify({ seed, history: [], best: 0, clears: 0, state: { phase: 'clear' } }))?.state
        .phase,
    ).toBe('draft');
  });
});
