import { it, expect } from 'vitest';
import { blank, enter, launch, settle, fresh, type Run } from './campaign';
import { offer, combos, modifiers, chooseRule, lockHand } from './hand';
import { buyEncore, encoreOffer, changeDeal } from './encore';
import { readBackup, backup } from './travel';

const loss = (r: Run) =>
  settle({ ...r, draft: undefined, battle: { ...r.battle!, phase: 'lost' } }, blank())[0];
const boss = (seed = 1) =>
  loss(
    launch(
      enter({
        ...fresh('campaign', 0, 0, seed),
        step: 12,
        path: Array(12).fill(0),
        phase: 'map',
        crumbs: 201,
      }),
    ),
  );

it('the alternate packet changes only the five choices and keeps a combo and every role', () => {
  for (let seed = 1; seed <= 120; seed++) {
    const lost = boss(seed),
      deal = encoreOffer(lost)!;
    const first = launch(lost),
      other = buyEncore(lost);
    expect(other.battle).toEqual({ ...first.battle!, encore: true });
    expect(offer(first.battle!)).toEqual(deal.original);
    expect(offer(other.battle!)).toEqual(deal.alternate);
    expect(deal.alternate.filter((x) => !deal.original.includes(x)).length).toBeGreaterThanOrEqual(3);
    expect(combos(deal.alternate).length).toBeGreaterThan(0);
    expect(new Set(deal.alternate.map((x) => modifiers[x][1])).size).toBe(4);
  }
});

it('requires explicit payment once and does not recharge on a replay, restore or switch', () => {
  const lost = boss();
  const paid = buyEncore(lost),
    other = offer(paid.battle!);
  expect(paid.crumbs).toBe(151);
  expect(paid.life).toBe(lost.life);
  expect(buyEncore(paid)).toBe(paid);
  const base = changeDeal(paid);
  expect(base.crumbs).toBe(paid.crumbs);
  expect(offer(base.battle!)).toEqual(offer(launch(lost).battle!));
  const pick = chooseRule(changeDeal(base), other[0]);
  expect(changeDeal(pick)).toBe(pick);
  const raw = backup({ version: 2, slots: { campaign: pick }, meta: blank() });
  const loaded = readBackup(raw).campaign!;
  expect(loaded.draft).toEqual([other[0]]);
  expect(offer(loaded.battle!)).toEqual(other);
  const ready = lockHand(chooseRule(chooseRule(loaded, other[1]), other[2]));
  expect(changeDeal(ready)).toBe(ready);
  const again = loss(ready);
  expect(encoreOffer(again)?.price).toBe(0);
  expect(buyEncore(again).crumbs).toBe(151);
  const forged = JSON.parse(raw);
  delete forged.campaign.winter.encores;
  expect(() => readBackup(JSON.stringify(forged))).toThrow();
});

it('rejects forged purchase attempts, ordinary fights and old campaigns with the original economy', () => {
  const lost = boss();
  const runs: Run[] = [
    { ...lost, crumbs: 49 },
    { ...lost, life: 0 },
    { ...lost, phase: 'defeated' },
    { ...lost, winter: undefined },
    { ...lost, mode: 'daily' },
    loss(launch(fresh('campaign'))),
  ];
  for (const run of runs) expect(buyEncore(run)).toBe(run);
});
