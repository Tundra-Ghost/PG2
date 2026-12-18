import { it, expect } from 'vitest';
import { blank, fresh, launch, settle, stop } from './campaign';
import type { Battle } from './types';
import { useCard } from './battle';
import { challenges, bonusProgress } from './bonus';

function table(i: number) {
  const r = launch({
    ...fresh('campaign', 2, 0, 814),
    chapter: Math.floor(i / 2),
    step: i % 2 ? 9 : 3,
    choice: 1,
  });
  expect(stop(r).challenge).toBe(i);
  expect(r.battle!.spec.goal).toBe(challenges[i].goal);
  return r;
}

it('pays the displayed optional reward once and still allows an ordinary win on each of the twelve tables', () => {
  const misses: ((b: Battle) => Partial<Battle>)[] = [
    () => ({ usedCards: ['blast'] }),
    () => ({ casualties: ['p1'] }),
    () => ({ kills: 1 }),
    (b) => ({ turn: b.limit - 1 }),
    () => ({ combo: 1 }),
    () => ({ casualties: ['p1', 'p2'] }),
    () => ({ usedCards: ['heal'] }),
    (b) => ({ units: b.units.filter((u) => u.id !== b.leader) }),
    () => ({ casualties: ['p1'] }),
    (b) => ({ turn: b.limit }),
    () => ({ combo: 2 }),
    () => ({ usedCards: ['time'] }),
  ];
  expect(misses).toHaveLength(challenges.length);
  challenges.forEach((c, i) => {
    const r = table(i);
    const b: Battle = {
      ...r.battle!,
      phase: 'won',
      kills: 4,
      combo: 3,
      roundKills: 0,
      turn: r.battle!.limit - 2,
      casualties: i === 5 ? ['p1'] : [],
    };
    const miss = { ...b, ...misses[i](b) };
    const hint = bonusProgress(c, miss);
    expect(hint.ok, c.title).toBe(false);
    expect(bonusProgress(c, b).ok, c.title).toBe(true);
    const [ok, meta] = settle({ ...r, battle: b }, blank());
    const [base, ordinary] = settle({ ...r, battle: miss }, blank());
    expect(base.phase).toBe('loot');
    expect(base.receipt).toContain(hint.label);
    expect(base.winter?.elites).toEqual([]);
    expect(ok.winter?.elites).toEqual([i]);
    expect(ok.crumbs - base.crumbs).toBe(c.crumbs);
    expect(meta.feathers - ordinary.feathers).toBe(3);
    expect(settle(ok, meta)).toEqual([ok, meta]);
    const [lost] = settle({ ...r, battle: { ...b, phase: 'lost' } }, blank());
    expect(lost.winter?.elites).toEqual([]);
  });
});

it('counts borrowed time for Express but charges Requiem for spending an item', () => {
  for (const i of [3, 9]) {
    const b = table(i).battle!;
    const progress = (state: Battle) => bonusProgress(challenges[i], state);
    b.turn = b.limit;
    expect(progress(b).state).toBe('risk');
    const next = useCard(b, 'time');
    expect(progress(next).state).toBe(i === 3 ? 'keep' : 'spent');
    expect(progress(next).label).toContain(i === 3 ? String(b.limit + 1) : 'Overtime');
  }
});

it('keeps a streak earned before the last reply and allows casualty recovery without resetting item use', () => {
  const frenzy = table(10).battle!;
  expect(bonusProgress(challenges[10], { ...frenzy, kills: 4, combo: 2, roundKills: 1 }).state).toBe(
    'building',
  );
  expect(bonusProgress(challenges[10], { ...frenzy, kills: 4, combo: 3, roundKills: 0 }).state).toBe('ready');
  const wire = table(11).battle!;
  const judge = (delta: Partial<Battle>) => bonusProgress(challenges[11], { ...wire, ...delta }).state;
  expect(judge({ casualties: ['p1'] })).toBe('risk');
  expect(judge({ casualties: [] })).toBe('keep');
  expect(judge({ casualties: [], usedCards: ['blast'] })).toBe('spent');
});
