import { expect, it } from 'vitest';
import { blank, fresh, launch, settle, type Run } from './campaign';
import { offer, lockHand, chooseRule } from './hand';
import { canScout, opening, planOpening } from './formation';
import { canRewind, minuteAvailable, rememberTurn, rewind } from './reprise';
import { enemyTurn, tickTimeout, useCard, usePower } from './battle';
import { restoreArchive } from './archive';
import type { Battle } from './types';

const start = () => launch(fresh('campaign', 0, 0, 518));
function resume(r: Run) {
  return restoreArchive(JSON.stringify({ slots: { campaign: r }, meta: blank() })).slots.campaign!;
}
function lock(r: Run) {
  return lockHand(offer(r.battle!).slice(0, 3).reduce(chooseRule, r));
}
function advance(r: Run, b: Battle): Run {
  return { ...r, battle: b, lastTurn: rememberTurn(r, b) };
}

it('uses the preview for the opening and never changes the original deal or random stream', () => {
  const r = start();
  const b = r.battle!;
  const initial = JSON.stringify(r);
  const ids = offer(b);
  const [a, c, d] = b.units.filter((u) => u.id !== b.leader && !u.enemy);
  const first = planOpening(r, [a.id, c.id]);
  const second = resume(planOpening(first, [a.id, d.id]));
  const projected = opening(second, ids.slice(0, 3));
  expect(offer(second.battle!)).toEqual(ids);
  expect(JSON.stringify(r)).toBe(initial);
  const final = lock(second);
  expect(final.battle).toEqual(projected);
  expect(final.battle!.openingSwap).toBeUndefined();
  expect(projected.rng).toBe(b.rng);
  expect(projected.danger).toEqual(b.danger);
  for (const [who, where] of [
    [a, d],
    [c, c],
    [d, a],
  ])
    expect(projected.units.find((u) => u.id === who.id)!.at).toBe(where.at);
  expect(lock(planOpening(second)).battle).toEqual(lock(r).battle);
  expect(planOpening(final, [a.id, c.id])).toBe(final);
});

it('reserves the swap for squad pieces in untimed new campaigns and sandbox', () => {
  const r = launch({ ...start(), relics: ['egg'] });
  const b = r.battle!;
  const a = b.units.find((u) => u.id !== b.leader && !u.enemy && !u.temp)!;
  for (const other of [
    a.id,
    b.leader,
    b.units.find((u) => u.enemy)!.id,
    b.units.find((u) => u.temp)!.id,
    'no-such-piece',
  ])
    expect(planOpening(r, [a.id, other])).toBe(r);
  expect(canScout({ ...r, winter: undefined })).toBe(false);
  expect(canScout(launch(fresh('sandbox')))).toBe(true);
  for (const mode of ['daily', 'blitz', 'endless'] as const) {
    const other = launch(fresh(mode));
    expect(canScout(other)).toBe(false);
    expect(minuteAvailable(lock(other))).toBe(false);
  }
});
it('returns to the start of a fatal turn including consumables and bonus actions, once per district', () => {
  const first = lock(start());
  const before = { ...first, battle: { ...first.battle!, turn: first.battle!.limit } };
  const cast = { ...advance(before, useCard(before.battle, 'heal')), hand: [] };
  const power = advance(cast, usePower(cast.battle!, cast.battle!.units[0].at));
  expect(power.battle!.power).toBeLessThan(cast.battle!.power);
  const passed = resume(advance(power, tickTimeout(power.battle!)));
  const lost = resume(advance(passed, enemyTurn(passed.battle!)));
  expect(canRewind(lost)).toBe(true);
  const again = resume(rewind(lost));
  expect(again.life).toBe(first.life);
  expect(again.hand).toEqual(first.hand);
  expect(again.battle!.units).toEqual(resume(before).battle!.units);
  expect(again.battle!.rng).toBe(first.battle!.rng);
  expect(again.battle!.power).toBe(first.battle!.power);
  expect(again.battle!.fx).toEqual([]);
  expect(minuteAvailable(again)).toBe(false);
  expect(minuteAvailable(lock(launch(again)))).toBe(false);
  expect(minuteAvailable(lock(launch(again, { ...again.battle!.spec, district: 1 })))).toBe(true);
  const [accepted] = settle(lost, blank());
  expect(accepted.life).toBe(first.life - 1);
  expect(accepted.lastTurn).toBeUndefined();
  expect(minuteAvailable(lock(launch(accepted)))).toBe(true);
});
it('forgets safe turns, concessions and wins and never crosses between unrelated tables', () => {
  const r = lock(start());
  const pass = advance(r, tickTimeout(r.battle!));
  const next = advance(pass, enemyTurn(pass.battle!));
  expect(next.battle!.phase).toBe('player');
  expect(next.lastTurn).toBeUndefined();
  const lost: Battle = { ...pass.battle!, phase: 'lost' };
  expect(rememberTurn(r, lost, true)).toBeUndefined();
  expect(rememberTurn(pass, { ...lost, phase: 'won' })).toBeUndefined();
  const other = advance(r, { ...lost, spec: { ...lost.spec, seed: 0 } });
  expect(rewind(other)).toBe(other);
  expect(rewind(pass)).toBe(pass);
});
