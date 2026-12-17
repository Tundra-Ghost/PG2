import { expect, it } from 'vitest';
import { launch, fresh } from '../Roost/campaign';
import type { Battle, Goal } from '../Roost/types';
import { air, stations, type Key } from './frequencies';
import { announcer, dialGags, recordings } from './recordings';
import { frequency } from './aerial';

function board(goal: Goal = 'heist'): Battle {
  const b = launch(fresh('campaign', 0, 0, 13)).battle!;
  b.phase = 'won';
  b.spec.goal = goal;
  b.spec.elite = false;
  b.kills = 1;
  b.turn = 2;
  b.limit = 7;
  return b;
}
function casualty(seq: number, enemy = true) {
  return { turn: 1, seq, target: 'Pawn', enemy, at: 1, source: 'Bird', reason: 'A squabble' };
}
it('keeps the hidden dial, presets, cross-talk and callbacks distinct', () => {
  const channels = [...stations.map((s) => s.frequency), ...Object.keys(dialGags).map(Number), frequency];
  expect(new Set(channels).size).toBe(channels.length);
  expect(channels.every((c) => c >= 880 && c <= 1080 && Number.isInteger(c))).toBe(true);
  expect(stations.map((s) => s.id).sort()).toEqual(Object.keys(recordings).sort());
  for (const [speaker, copy] of [...Object.values(recordings), ...Object.values(dialGags)]) {
    expect(announcer(speaker)).toBeTruthy();
    expect(copy.length).toBeLessThan(140);
  }
});
it('produces no signal before a win or during a private train rehearsal', () => {
  const b = board('hunt');
  b.turn = 1;
  for (const phase of ['player', 'enemy', 'lost'] as const) expect(air({ ...b, phase })).toEqual([]);
  b.spec.rail = 1;
  expect(air(b)).toEqual([]);
});
it('recognises every broadcast from the last position without mutating it', () => {
  const b = board();
  const captain = b.units.find((u) => u.id === b.leader)!;
  const pawn = b.spec.units.find((u) => u.kind === 'pawn')!;
  const fixtures: Record<Key, Battle> = {
    seconds: { ...board('hunt'), turn: 1 },
    sunday: { ...board('escort'), units: [{ ...captain, at: 0 }] },
    short: { ...b, w: 4, kills: 4 },
    storm: { ...b, mayhem: 2 },
    molt: { ...b, units: [{ ...captain, id: pawn.id, kind: 'queen' }] },
    smuggler: { ...b, kills: 0 },
    last: { ...b, units: [captain] },
    time: { ...b, turn: b.limit },
    echo: { ...b, revived: true },
    quads: { ...b, deaths: Array.from({ length: 4 }, () => casualty(2)) },
    crown: { ...board('boss'), units: [{ ...captain, hp: 1 }] },
    watch: board('survive'),
    tax: { ...b, collected: 5 },
    fuse: { ...board('frenzy'), kills: 6 },
    toll: { ...board('hold'), kills: 0 },
    flag: { ...board('turf'), targets: [1, 2, 3], units: [1, 2, 3].map((at) => ({ ...captain, at })) },
    vendetta: { ...b, spec: { ...b.spec, elite: true } },
    post: { ...board('boss'), kills: 10 },
    cover: { ...b, units: [1, 2, 3, 4, 5].map((at) => ({ ...captain, at, shield: 1 })) },
    stand: { ...board('clear'), turn: 1 },
  };
  expect(air(b)).toEqual([]);
  for (const item of stations) {
    const source = fixtures[item.id];
    const before = JSON.stringify(source);
    expect(
      air(source).map((s) => s.id),
      item.title,
    ).toContain(item.id);
    expect(JSON.stringify(source)).toBe(before);
  }
});
it('does not confuse a friendly defeat, split combo or final survival wave with a feat', () => {
  const b = board('survive');
  b.turn = b.limit;
  b.deaths = [casualty(1), casualty(2), casualty(2), casualty(2), casualty(2, false)];
  expect(air(b)).toEqual([]);
});
