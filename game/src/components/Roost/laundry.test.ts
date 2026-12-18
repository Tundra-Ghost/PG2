import { canChangeDeal, changeDeal } from './encore';
import { describe, expect, it } from 'vitest';
import { blank, fresh, launch, type Run } from './campaign';
import { backup, readBackup } from './travel';
import { combos, chooseRule, lockHand, modifiers, offer, type Rule } from './hand';
import { counter, orders, press, takeTicket, validSlip, washCost } from './laundry';

const shop = (seed = 0, chapter = 2): Run => ({
  ...fresh('campaign', seed % 8, seed % 4, seed),
  phase: 'shop',
  chapter,
  wins: chapter * 10 + 2,
  crumbs: 600,
  step: 2,
  path: [0, 0],
});
function ticket(seed = 0, chapter = 2) {
  const [r] = takeTicket(shop(seed, chapter), blank());
  return launch({ ...r, step: 3, path: [0, 0, 0], phase: 'map' });
}
function restore(r: Run) {
  return readBackup(backup({ version: 2, slots: { campaign: r }, meta: { ...blank(), laundry: true } }))
    .campaign;
}

describe('night laundry', () => {
  it('a free ticket leaves the shop, rival letter, stake and wallet undisturbed', () => {
    const stop = shop(),
      meta = blank();
    expect(counter(stop)).toBe('open');
    const [r, m] = takeTicket(stop, meta);
    expect(m.laundry).toBe(true);
    expect(r).toEqual({ ...stop, winter: { ...stop.winter, laundry: { ticket: 2, punches: [] } } });
    expect(counter(r)).toBe('held');
    expect(takeTicket(r, m)[0]).toBe(r);
    expect(restore(r)).toEqual(r);
    expect(orders(r)).toEqual([]);
    expect(counter({ ...r, chapter: 3 })).toBe('open');
  });
  it('protects the campaign premise, legacy campaigns, detours and every other mode', () => {
    const r = shop();
    const outside: Run[] = [
      shop(0, 1),
      { ...r, phase: 'loot' },
      { ...r, winter: undefined },
      { ...r, winter: { ...r.winter!, servicesVersion: undefined } },
      { ...r, winter: { ...r.winter!, detour: 8 } },
    ];
    for (const mode of ['daily', 'sandbox', 'endless', 'blitz'] as const) outside.push({ ...r, mode });
    for (const other of outside) {
      expect(counter(other)).toBeUndefined();
      expect(takeTicket(other, blank())[0]).toBe(other);
    }
  });
  it('retains one named combo and every role across 512 offers, including boss retries', () => {
    const goals = new Set<string>();
    for (let i = 0; i < 256; i++) {
      const open = ticket(i, 2 + (i % 4));
      for (const step of [3 + (Math.floor(i / 8) % 2), 12]) {
        const r = launch({ ...open, step, phase: 'map', choice: i % 2 && step !== 12 ? 1 : 0 });
        const b = r.battle!;
        if (step === 12 && i % 2) b.encore = true;
        goals.add(b.spec.goal);
        const hand = offer(b),
          rng = b.rng;
        const proposals = orders(r);
        expect(proposals.length).toBeGreaterThan(0);
        for (const swap of proposals) {
          const next = press(r, swap);
          const five = offer(next.battle!);
          expect(five.filter((id) => hand.includes(id))).toHaveLength(4);
          expect(new Set(five).size).toBe(5);
          expect(new Set(five.map((id) => modifiers[id][1])).size).toBe(4);
          expect(combos(five).some((c) => combos(hand).includes(c))).toBe(true);
          expect(next.battle!.rng).toBe(rng);
          expect(next.battle!.units).toBe(b.units);
          expect(next.crumbs).toBe(r.crumbs - washCost(r));
          expect(orders(next)).toEqual([]);
          expect(press(next, swap)).toBe(next);
          expect(validSlip(next)).toBe(true);
        }
      }
    }
    expect(goals.size).toBeGreaterThan(6);
  }, 30000);
  it('travels with a partly marked hand, keeps the same slots and consumes the ticket on a retry', () => {
    const r = ticket(7),
      swap = orders(r)[0];
    const original = offer(r.battle!);
    const picks = [swap[0], ...original.filter((id) => id !== swap[0]).slice(0, 2)];
    const placed = picks.reduce(chooseRule, r);
    const patched = restore(press(placed, swap));
    expect(patched.draft).toEqual([swap[1], picks[1], picks[2]]);
    expect(offer(patched.battle!)[original.indexOf(swap[0])]).toBe(swap[1]);
    const ready = restore(lockHand(patched));
    expect(ready.battle?.restitch).toBeUndefined();
    expect(ready.battle?.rules).toEqual(patched.draft);
    const again = launch({ ...ready, phase: 'lost' });
    expect(orders(again)).toEqual([]);
    expect(offer(again.battle!)).toEqual(original);
    expect(again.crumbs).toBe(540);
  });
  it('locks the purchased patch to the visible boss deal until the next retry', () => {
    const r = launch({ ...ticket(2), phase: 'map', step: 12, path: Array(12).fill(0) });
    r.winter!.encores = [r.battle!.spec.district];
    expect(canChangeDeal(r)).toBe(true);
    const second = changeDeal(r);
    expect(second.battle?.encore).toBe(true);
    const washed = restore(press(second, orders(second)[0]));
    expect(canChangeDeal(washed)).toBe(false);
    expect(changeDeal(washed)).toBe(washed);
    const retry = launch({ ...washed, phase: 'lost' });
    expect(canChangeDeal(retry)).toBe(true);
    expect(orders(retry)).toEqual([]);
    expect(retry.crumbs).toBe(washed.crumbs);
  });
  it('rejects fabricated card pairs and punches, underpayment and preselection without a voucher', () => {
    const r = ticket(),
      swap = orders(r)[0];
    for (const blocked of [
      { ...r, crumbs: 59 },
      { ...r, chapter: 3 },
      { ...r, winter: undefined },
      { ...r, draft: undefined },
      { ...r, winter: { ...r.winter!, laundry: undefined } },
    ])
      expect(press(blocked, swap)).toBe(blocked);
    expect(press(r, [swap[0], swap[0]])).toBe(r);
    const paid = press(r, swap);
    const invalid: [Rule, Rule] = [swap[0], swap[0]];
    expect(() => restore({ ...paid, battle: { ...paid.battle!, restitch: invalid } })).toThrow();
    for (const punches of [[], [2, 2], [1], [2, 3]])
      expect(() =>
        restore({ ...paid, winter: { ...paid.winter!, laundry: { ticket: 2, punches } } }),
      ).toThrow();
  });
});
