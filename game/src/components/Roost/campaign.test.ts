import { it, expect } from 'vitest';
import {
  blank,
  buy,
  canEvolve,
  deals,
  district,
  enter,
  evolve,
  finale,
  fresh,
  launch,
  next,
  route,
  settle,
  spec,
  type Run,
} from './campaign';
import { act } from './battle';

it('generates six unique districts and 60 tables, with routes stable over reloads', () => {
  for (let i = 0; i < 12; i++) {
    const r = fresh('campaign', 0, 0, i);
    const districts = new Set();
    for (let chapter = 0; chapter < 6; chapter++) {
      const run = { ...r, chapter };
      const rows = route(run);
      expect(rows).toEqual(route(JSON.parse(JSON.stringify(run))));
      expect(rows).toHaveLength(13);
      expect(rows[12][0].kind).toBe('boss');
      expect(
        rows.filter(
          (row) =>
            row[0].kind in { bakery: 1, market: 1, nest: 1, statue: 1, alley: 1, fountain: 1, mystery: 1 },
        ),
      ).toHaveLength(3);
      districts.add(district(run));
      expect(finale(run)).toBe(chapter === 5);
    }
    expect(districts.size).toBe(6);
  }
});
it('daily uses one UTC seed, difficulty and captain across profiles', () => {
  const daily = fresh('daily', 0, 2, 453, '2026-07-19', 2);
  expect(fresh('daily', 3, 0, 23, '2026-07-19')).toEqual(daily);
  expect(fresh('daily', 0, 0, 453, '2026-07-18').seed).not.toBe(daily.seed);
  expect(finale({ ...daily, mode: 'endless', chapter: 100 })).toBe(false);
});
it('resolves a clean wager once, pays XP only to the acting bird, and grants one pick', () => {
  const r = launch({ ...fresh('campaign'), wager: true });
  const b = r.battle!;
  const [loot, meta] = settle({ ...r, battle: { ...b, phase: 'won', earned: 4, xp: { p1: 6 } } }, blank());
  expect(loot.crumbs).toBe(67);
  expect(loot.contracts).toBe(1);
  expect(meta.wins).toBe(1);
  expect(settle(loot, meta)).toEqual([loot, meta]);
  expect(loot.squad.filter(canEvolve)).toHaveLength(1);
  const improved = evolve(loot, 'p1', 'bomb');
  expect(improved.squad[1].evo).toBe('bomb');
  expect(evolve(improved, 'p1', 'mimic')).toBe(improved);
  const id = deals(improved, 'p1')[0].id;
  const after = buy(improved, 'p1', id);
  expect(after.step).toBe(1);
  expect(buy(after, 'p1', id)).toBe(after);
  expect(route(after)[8][1].fugitive).toBe(true);
});
it('teleports the silver thief only to an unoccupied tile and unlocks the cosmetic reward', () => {
  const r = launch({ ...fresh('campaign'), step: 8, choice: 1, contracts: 1 });
  const b = r.battle!;
  const thief = b.units.find((u) => u.id === b.mark)!;
  const rook = { ...b.units[0], at: 0, kind: 'rook' as const };
  const hit = act({ ...b, holes: [], terrain: {}, units: [rook, { ...thief, at: 1 }] }, 0, 1);
  expect(hit.units.find((u) => u.id === b.mark)?.at).not.toBe(1);
  expect(new Set(hit.units.map((u) => u.at)).size).toBe(2);
  expect(settle({ ...r, battle: { ...hit, phase: 'won' } }, blank())[1].secrets).toBe(1);
});
it('applies market prices and refuses overspending or buying a sold item twice', () => {
  const options = Array.from({ length: 50 }, (_, seed) => fresh('campaign', 0, 0, seed));
  const r = options.find((x) => route(x)[2][0].kind === 'bakery')!;
  const market = enter({ ...r, step: 2, crumbs: 0 });
  expect(buy(market, 'p1', 'time')).toBe(market);
  const paid = buy({ ...market, crumbs: 30 }, 'p1', 'time');
  expect(paid.crumbs).toBe(15);
  expect(paid.hand).toContain('time');
  expect(buy(paid, 'p1', 'time')).toBe(paid);
});
it('loss halves wagered savings and costs a life without granting progress', () => {
  const r = launch({ ...fresh('campaign'), life: 1, wager: true, crumbs: 100 });
  const [loss, meta] = settle({ ...r, battle: { ...r.battle!, phase: 'lost' } }, blank());
  expect(loss.crumbs).toBe(50);
  expect(loss.phase).toBe('defeated');
  expect(meta).toEqual(blank());
});

it('settles a wager once per opt-in, including retries restored from an older loss screen', () => {
  const first = launch(enter({ ...fresh('campaign'), step: 12, phase: 'map', wager: true, crumbs: 500 }));
  const lose = (r: Run) => settle({ ...r, battle: { ...r.battle!, phase: 'lost' } }, blank())[0];
  const loss = lose(first);
  expect(loss.receipt).toContain('−250');
  expect(loss.wager).toBe(false);
  for (const after of [loss, { ...loss, wager: true }]) {
    const retry = launch(after);
    expect(retry.wager).toBe(false);
    const second = lose(retry);
    expect(second.crumbs).toBe(250);
    expect(second.receipt).not.toContain('Wager');
    const again = enter({ ...second, phase: 'map', battle: undefined, wager: true });
    expect(lose(launch(again)).crumbs).toBe(125);
  }
});
