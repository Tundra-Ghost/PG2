import { expect, it } from 'vitest';
import {
  blank,
  buy,
  courierOffer,
  deals,
  enter,
  fresh,
  launch,
  relicShelf,
  reserveCharge,
  route,
  settle,
  type Run,
} from './campaign';
import { advanceScene } from './Chapter';
import { reviewOffer } from './aftermathView';
import { offer } from './hand';
function shelf(kind: string) {
  for (let seed = 0; seed < 100; seed++) {
    const r = fresh('campaign', 0, 0, seed);
    const step = route(r).findIndex((row) => row[0].kind === kind);
    if (step !== -1) return enter({ ...r, step, crumbs: 500 });
  }
  throw Error('No such store');
}
const ordinary = (r: Run) => deals(r, 'p1').find((x) => reviewOffer(r, x).type === 'Relic');
for (const [store, cost] of [
  ['bakery', 45],
  ['market', 60],
] as const) {
  it(store + ' restocks one paid relic at a premium and leaves supplies available', () => {
    const r = shelf(store);
    expect(relicShelf(r)).toEqual({ bought: 0, price: cost, second: cost + 30 });
    expect(ordinary(r)!.cost).toBe(cost);
    const paid = buy(r, 'p1', ordinary(r)!.id);
    const resumed = JSON.parse(JSON.stringify(paid));
    expect(ordinary(resumed)!.cost).toBe(cost + 30);
    expect(ordinary(resumed)!.id).not.toBe(ordinary(r)!.id);
    const final = buy(resumed, 'p1', ordinary(resumed)!.id);
    expect(final.crumbs).toBe(500 - cost * 2 - 30);
    expect(ordinary(final)).toBeUndefined();
    expect(buy(final, 'p1', 'blast').hand).toContain('blast');
  });
}
it('supplies and curses never consume a paid slot, unversioned saves keep the old stock', () => {
  const r = shelf('market');
  const curse = deals(r, 'p1').find((d) => d.title.startsWith('Cursed'))!;
  expect(relicShelf(buy(r, 'p1', curse.id))!.bought).toBe(0);
  expect(relicShelf(buy(r, 'p1', 'blast'))!.bought).toBe(0);
  delete r.winter!.marketVersion;
  const bought = buy(r, 'p1', ordinary(r)!.id);
  expect(relicShelf(bought)).toBeUndefined();
  expect(ordinary(bought)!.cost).toBe(60);
});
function boss(): Run {
  return { ...fresh('campaign', 0, 0, 5), crumbs: 201, step: 12, phase: 'map', wager: true };
}
it('shows the after-price wager and charges once at the duel-to-draft boundary', () => {
  const r = boss();
  const reserved = reserveCharge(r, true);
  expect(reserved.crumbs).toBe(201);
  expect(courierOffer(reserved)?.after).toBe(151);
  expect(courierOffer(reserveCharge(reserved, false))?.after).toBe(201);
  const before = launch(enter(r));
  const [after] = advanceScene(JSON.parse(JSON.stringify(enter(reserved))), blank());
  expect(after.battle!.power).toBe(before.battle!.power + 1);
  expect(after.battle!.fx.some((f) => f.cue === 'recharge')).toBe(true);
  expect(after.crumbs).toBe(151);
  expect(offer(after.battle!)).toEqual(offer(before.battle!));
  const [loss] = settle({ ...after, battle: { ...after.battle!, phase: 'lost' } }, blank());
  expect(loss.crumbs).toBe(76);
  const retry = launch(loss);
  expect(retry.battle!.power).toBe(before.battle!.power);
  expect(retry.crumbs).toBe(76);
  expect(retry.wager).toBe(false);
  expect(courierOffer({ ...loss, phase: 'map' })).toBeUndefined();
});
it('blocks invalid orders and rechecks balance if the player cleanses a curse after reserving', () => {
  const r = boss();
  for (const invalid of [
    { ...r, crumbs: 2 },
    { ...r, step: 0 },
    { ...r, winter: undefined },
    { ...r, mode: 'daily' as const },
  ])
    expect(reserveCharge(invalid, true)).toBe(invalid);
  const expensive = { ...r, chapter: 5 };
  expect(courierOffer(expensive)!.price).toBe(200);
  const refused = launch(enter({ ...reserveCharge(expensive, true), crumbs: 195 }));
  expect(refused.crumbs).toBe(195);
  expect(refused.battle!.spec.courierCharge).toBeUndefined();
});
