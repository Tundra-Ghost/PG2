import { expect, it } from 'vitest';
import { fresh, launch } from './campaign';
import { offer, modifiers, lockHand, chooseRule, type Rule } from './hand';
import { act, enemyTurn, tickTimeout, moves } from './battle';

it('deals five compatible rules with all four families and saves selections in each mode', () => {
  const seen = new Set<string>();
  for (const mode of ['campaign', 'blitz', 'endless', 'daily', 'sandbox'] as const) {
    for (let i = 0; i < 50; i++) {
      const r = launch(fresh(mode, i % 8, i % 4, i, '2026-12-01'));
      const options = offer(r.battle!);
      expect(new Set(options).size).toBe(5);
      expect(new Set(options.map((id) => modifiers[id][1])).size).toBe(4);
      options.forEach((id) => seen.add(id));
      const half = chooseRule(r, options[0]);
      expect(lockHand(half)).toBe(half);
      const resumed = JSON.parse(JSON.stringify(half));
      expect(offer(resumed.battle)).toEqual(options);
      const selected = chooseRule(chooseRule(resumed, options[1]), options[2]);
      expect(chooseRule(selected, options[3])).toBe(selected);
      const ready = lockHand(selected);
      expect(ready.draft).toBeUndefined();
      expect(ready.battle!.rules).toEqual(options.slice(0, 3));
      expect(ready.relics).toEqual(r.relics);
      expect(ready.hand).toEqual(r.hand);
      expect(lockHand(ready)).toBe(ready);
      expect(launch(ready).draft).toEqual([]);
      expect(launch(ready).battle!.rules).toBeUndefined();
    }
  }
  expect(seen.size).toBe(Object.keys(modifiers).length);
});
it('simulates every three-card choice for a district boss and each normal mission', () => {
  for (const goal of ['hunt', 'turf', 'clear', 'hold', 'survive', 'escort', 'heist', 'frenzy', 'boss'] as const) {
    const base = fresh('campaign', 0);
    const r = launch(base, {
      seed: 676,
      difficulty: 2,
      hero: 0,
      goal,
      units: base.squad,
      level: 40,
      elite: true,
      relics: ['clock', 'armor'],
      district: 3,
    });
    const all = offer(r.battle!);
    for (let i = 0; i < 5; i++)
      for (let j = i + 1; j < 5; j++) {
        const draft = all.filter((_, k) => k !== i && k !== j);
        const b = lockHand({ ...r, draft }).battle!;
        expect(b.limit).toBeGreaterThan(2);
        expect(b.units.every((u) => u.hp > 0)).toBe(true);
        expect(b.rules).toEqual(draft);
        expect(b.units.some((u) => moves(b, u.at).length > 0)).toBe(true);
      }
  }
});
it('awards a bonus action only for the first capture and blocks only the first marked strike', () => {
  const b = launch(fresh('campaign', 0, 0, 372)).battle!;
  b.rules = ['bunker', 'frost', 'ambrosia'] as Rule[];
  const u = b.units.find((p) => !p.enemy && p.kind === 'knight')!;
  const target = moves(b, u.at)[0];
  b.units.push({ ...u, id: 'dummy', at: target, enemy: true });
  const next = act(b, u.at, target);
  expect(next.phase).toBe('player');
  expect(next.meter).toBe(14);
  next.hazard = 'train';
  next.danger = [target];
  const after = enemyTurn(tickTimeout(next));
  expect(after.sheltered).toBe(true);
  expect(after.fx.some((f) => f.cue === 'bunker')).toBe(true);
});
