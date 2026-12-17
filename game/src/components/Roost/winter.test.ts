import { it, expect } from 'vitest';
import {
  blank,
  buy,
  canMutate,
  canCleanse,
  cleanse,
  choices,
  deals,
  decide,
  district,
  enter,
  evolve,
  finale,
  fresh,
  journey,
  launch,
  mutate,
  next,
  note,
  route,
  settle,
  spec,
  stop,
  trade,
  type Meta,
  type Run,
} from './campaign';
import { challenges, destinies, events, rivals, rivalMemory } from './winter';
import { cursed, mutations } from './lore';

function won(r: Run, meta: Meta = blank()): [Run, Meta] {
  const x = launch(r);
  const battle = { ...x.battle!, phase: 'won' as const, turn: 1, kills: 6, combo: 4, casualties: [] };
  return settle({ ...x, battle }, meta);
}

it('plays every branch and both detours, reloading after each transition', () => {
  for (const detour of [false, true])
    for (const fork of [false, true]) {
      let r = fresh('campaign', 0, 0, 47);
      let meta = blank();
      const visited: number[] = [];
      const letters: number[] = [];
      for (let i = 0; i < 400 && r.phase !== 'victory'; i++) {
        r = JSON.parse(JSON.stringify(r));
        if (r.phase === 'intro') {
          visited.push(district(r));
          r = { ...r, phase: 'map' };
        } else if (r.phase === 'map') {
          const right = route(r)[r.step][1];
          const choice =
            right && (right.event !== undefined || right.challenge !== undefined || right.fugitive) ? 1 : 0;
          if (right?.event !== undefined) letters.push(right.event);
          r = enter({ ...r, choice, wager: r.step === 0 });
        } else if (r.phase === 'fight' || r.phase === 'duel') {
          [r, meta] = won(r, meta);
        } else if (r.phase === 'shop' || r.phase === 'loot') {
          r = next(r);
        } else if (r.phase === 'ending') r = journey(r);
        else if (r.phase === 'decision') {
          const list = choices(r);
          const pick =
            (detour ? list.find((c) => c.secret || c.verdict === 4) : undefined) ??
            (fork ? list.find((c) => c.district === 6 || c.district === 7) : undefined) ??
            list[0];
          [r, meta] = decide(r, meta, pick.id);
        } else throw Error(r.phase);
      }
      expect(visited.filter((d) => d < 8)).toEqual([0, fork ? 6 : 1, 2, fork ? 7 : 3, 4, 5]);
      expect(visited.filter((d) => d >= 8)).toEqual(detour ? [8, 9] : []);
      expect(new Set(letters).size).toBe(18);
      expect(r.phase).toBe('victory');
      expect(r.wins).toBe(detour ? 66 : 60);
      expect(meta.challenges?.length).toBe(12);
      expect(meta.clears).toBe(1);
      expect(meta.endings).toEqual([destinies[detour ? 4 : 0][0]]);
      expect(meta.roster).not.toContain(undefined);
    }
});
it('retains unclaimed detours at the final summit, returns to the final boss and checks ending requirements again', () => {
  const base = fresh('campaign');
  const w = { ...base.winter!, elites: [1, 2, 3], thief: true };
  const path = Array(11).fill(1);
  let r = next({ ...base, chapter: 5, step: 11, path, winter: w });
  expect(choices(r).map((c) => c.district)).toEqual([5, 8, 9]);
  for (const d of [9, 8]) {
    [r] = decide(r, blank(), 'secret-' + d);
    expect(finale(r)).toBe(false);
    expect(district(r)).toBe(d);
    r = journey(next(won({ ...r, step: 2 })[0]));
  }
  expect(r.path).toEqual([...path, 0]);
  expect(finale(r)).toBe(true);
  expect(r.step).toBe(12);
  expect(stop(r).kind).toBe('boss');
  r = next(won(r)[0]);
  expect(
    choices(r)
      .filter((c) => !c.blocked)
      .map((c) => c.verdict),
  ).toEqual([0, 1, 4]);
  expect(decide(r, blank(), 'crown-2')[0]).toBe(r);
  expect(decide(r, blank(), 'crown-3')[0]).toBe(r);
  const open = { ...r, blessings: 2, winter: { ...r.winter!, allies: [0, 2] } };
  for (const i of [0, 1, 2, 3, 4]) {
    const [out, m] = decide(open, blank(), 'crown-' + i);
    expect(out.phase).toBe('ending');
    expect(m.endings).toEqual([destinies[i][0]]);
    expect(decide(out, m, 'crown-0')[1]).toBe(m);
  }
});
it('preserves a legacy route and leaves short modes on their original progression', () => {
  const old = { ...fresh('campaign', 0, 0, 55), winter: undefined };
  const sequence = [0, 1, 2, 3, 4, 5].map((chapter) => district({ ...old, chapter }));
  expect(sequence.slice().sort()).toEqual([0, 1, 2, 3, 4, 5]);
  expect(journey(old).phase).toBe('intro');
  expect(journey({ ...old, chapter: 5 }).phase).toBe('victory');
  for (const mode of ['daily', 'blitz', 'endless', 'sandbox'] as const) {
    const r = fresh(mode);
    expect(r.winter).toBeUndefined();
    expect(choices(r)).toEqual([]);
  }
});
it('deals every letter across seeds, resolves each once, and makes aid and revenge visible before the next fight', () => {
  const seen = new Set<number>();
  for (let seed = 0; seed < 8; seed++) {
    const base = fresh('campaign', 0, 0, seed);
    for (let chapter = 0; chapter < 6; chapter++) {
      const rows = route({ ...base, chapter });
      for (const i of [2, 6, 10]) seen.add(rows[i][1].event!);
    }
    const r = enter({ ...base, step: 2, choice: 1 });
    const id = stop(r).rival!;
    expect(deals(r, 'p1')).toHaveLength(2);
    const ally = buy(r, 'p1', 'share');
    expect(deals(ally, 'p1')).toHaveLength(0);
    const helped = { ...next(ally), choice: 1 };
    expect(spec(helped).relics).toContain(rivals[id].gift);
    expect(helped.relics).not.toContain(rivals[id].gift);
    expect(note(helped)).toContain(rivals[id].name);
    const foe = { ...next(buy(r, 'p1', 'keep')), choice: 1 };
    expect(spec(foe).difficulty).toBe(base.difficulty + 1);
    expect(note(foe)).toContain('revenge');
  }
  expect(events.length).toBe(24);
  expect(seen.size).toBe(events.length);
});
it('makes a failed elite condition optional and settles the bonus only once', () => {
  const r = { ...fresh('campaign'), step: 3, choice: 1 };
  const [ok, m] = won(r);
  expect(ok.winter?.elites).toEqual([0]);
  const x = launch(r);
  const [miss, m2] = settle({ ...x, battle: { ...x.battle!, phase: 'won', usedCards: ['time'] } }, blank());
  expect(miss.phase).toBe('loot');
  expect(miss.winter?.elites).toEqual([]);
  expect(m.feathers - m2.feathers).toBe(3);
  expect(ok.crumbs - miss.crumbs).toBe(challenges[0].crumbs);
  expect(settle(ok, m)).toEqual([ok, m]);
});
it('requires 14 XP for one appropriate mutation and prevents mid-battle edits', () => {
  const base = fresh('campaign');
  const r = evolve({ ...base, squad: base.squad.map((p) => ({ ...p, xp: 13 })) }, 'p1', 'bomb');
  expect(canMutate(r.squad[1])).toBe(false);
  const ready = { ...r, squad: r.squad.map((p) => ({ ...p, xp: 14 })) };
  expect(mutate(ready, 'p1', 'bogus')).toBe(ready);
  const id = mutations.bomb[0];
  const out = mutate(ready, 'p1', id);
  expect(out.squad[1].mutation).toBe(id);
  expect(mutate(out, 'p1', mutations.bomb[1])).toBe(out);
  const battle = launch(ready);
  expect(mutate(battle, 'p1', id)).toBe(battle);
});
it('offers curses explicitly, limits cleansing, and unlocks new relic draws without carrying stats', () => {
  const base = fresh('campaign');
  const [loot] = won({ ...base, step: 3, choice: 1 });
  const curse = deals(loot, 'p1').find((o) => o.title.startsWith('Cursed'))!;
  const r = buy(loot, 'p1', curse.id);
  expect(r.relics).toContain(curse.id);
  const rich = { ...r, crumbs: 150, relics: [...cursed] };
  const clean = cleanse(rich, cursed[0]);
  expect(clean.crumbs).toBe(85);
  expect(canCleanse(clean)).toBe(false);
  expect(cleanse(clean, cursed[1])).toBe(clean);
  expect(canCleanse({ ...clean, chapter: 1 })).toBe(true);
  const earned = fresh('campaign', 0, 0, 55, undefined, 0, { ...blank(), feathers: 99, secrets: 1, detours: [9] });
  expect(earned.winter?.vault).toHaveLength(3);
  expect(base.winter?.vault).toHaveLength(0);
  expect(earned.squad).toEqual(base.squad);
  expect(earned.relics).toEqual([]);
});

it('recalls letters, wins and losses across runs without transferring alliances or stats', () => {
  const run = fresh('campaign', 0, 0, 222);
  const letter = enter({ ...run, step: 2, choice: 1 });
  const id = stop(letter).rival!;
  const [a, m] = trade(letter, blank(), 'p1', 'share');
  expect(m.rivalHistory?.[id]?.aid).toBe(1);
  expect(trade(a, m, 'p1', 'share')[1]).toBe(m);
  const aidLine = rivalMemory(m, id);
  const [_, after] = won({ ...next(a), choice: 1 }, m);
  expect(rivalMemory(after, id)).not.toBe(aidLine);
  const freshLetter = enter({ ...fresh('campaign', 0, 0, 222), step: 2, choice: 1 });
  const [enemy, angry] = trade(freshLetter, after, 'p1', 'keep');
  const f = launch({ ...next(enemy), choice: 1 });
  const [loss, record] = settle({ ...f, battle: { ...f.battle!, phase: 'lost' } }, angry);
  expect(record.rivalHistory?.[id]).toEqual({ wins: 1, losses: 1, aid: 1, feuds: 1, last: 'loss' });
  expect(settle(loss, record)[1]).toBe(record);
  expect(fresh('campaign', 0, 0, 222, undefined, 0, JSON.parse(JSON.stringify(record)))).toEqual(run);
  expect(fresh('daily', 0, 0, 222, undefined, 0, record)).toEqual(fresh('daily'));
});
