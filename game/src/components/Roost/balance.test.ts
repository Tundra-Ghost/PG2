import { offer, lockHand, chooseRule } from './hand';
import { describe, expect, it } from 'vitest';
import { act, enemyTurn, moves, powerTargets, startBattle, tickTimeout, usePower, useCard } from './battle';
import {
  blank,
  choices,
  decide,
  buy,
  canEvolve,
  deals,
  enter,
  evolve,
  fresh,
  journey,
  launch,
  next,
  settle,
  type Run,
} from './campaign';
import type { Battle, Fighter, Goal, Kind, Spec } from './types';

const objectives: Goal[] = ['heist', 'hunt', 'hold', 'survive', 'escort', 'frenzy', 'turf', 'clear', 'boss'];
const flock: Kind[] = ['king', 'pawn', 'pawn', 'knight', 'bishop', 'rook', 'knight', 'rook'];

function encounter(district: number, goal: Goal, seed: number): Spec {
  return {
    seed,
    district,
    goal,
    level: district * 10 + 10,
    difficulty: 0,
    elite: false,
    hero: seed % 8,
    units: flock.map((kind, i) => ({
      id: 'p' + i,
      xp: 8,
      kind,
      evo: i === 1 ? 'bomb' : i === 3 ? 'berserker' : undefined,
    })),
    relics: ['armor', 'echo', 'shock', 'fang', 'clock', 'clone'],
  };
}

// This player sees only displayed target squares and takes the first highest-scoring move.
// Keep the strategy deliberately simple to catch inaccessible objectives on real layouts.
function score(b: Battle, actor: Fighter, to: number) {
  const dist = (a: number, c: number) =>
    Math.max(Math.abs((a % b.w) - (c % b.w)), Math.abs(Math.floor(a / b.w) - Math.floor(c / b.w)));
  const goal = b.spec.goal;
  let value = b.danger.includes(to) ? -3 : 0;
  if (b.units.some((p) => p.at === to && p.enemy)) value += 6;
  if (actor.kind === 'knight' && (actor.evo === 'stampede' || b.spec.relics.includes('shock')))
    value += 5 * b.units.filter((p) => p.enemy && dist(to, p.at) === 1).length;
  if (goal === 'hold' || goal === 'turf') {
    if (b.targets.includes(to)) value += 22;
    if (b.targets.includes(actor.at)) value -= 20;
  }
  if (goal === 'escort' && actor.id === b.leader)
    value += 9 * (Math.floor(actor.at / b.w) - Math.floor(to / b.w));
  let targets = b.targets;
  if (goal === 'heist' && b.collected < 3) targets = b.bread;
  if (goal === 'clear') targets = b.units.filter((p) => p.enemy).map((p) => p.at);
  if (goal !== 'escort' && targets.length) {
    if (targets.includes(to)) value += 30;
    value +=
      Math.min(...targets.map((i) => dist(actor.at, i))) - Math.min(...targets.map((i) => dist(to, i)));
  }
  return value;
}

function play(b: Battle): Battle {
  if (b.phase === 'enemy') return enemyTurn(b);
  const target = powerTargets(b)[0];
  if (target !== undefined) return usePower(b, target);
  const options = b.units
    .filter((p) => !p.enemy)
    .flatMap((p) =>
      moves(b, p.at).map((to) => ({
        from: p.at,
        to,
        value: score(b, p, to),
      })),
    );
  const best = options.sort((a, c) => c.value - a.value)[0];
  return best ? act(b, best.from, best.to) : tickTimeout(b);
}

function checkBoard(b: Battle) {
  const occupied = new Set<number>();
  for (const p of b.units) {
    if (!(p.hp > 0 && p.hp <= p.maxHp)) throw Error('Invalid hit points for ' + p.id);
    if (
      !Number.isInteger(p.at) ||
      p.at < 0 ||
      p.at >= b.w * b.h ||
      b.terrain[p.at] === 'wall' ||
      b.holes.includes(p.at)
    ) {
      throw Error('Unplayable square ' + p.at);
    }
    if (occupied.has(p.at)) throw Error('Two units on square ' + p.at);
    occupied.add(p.at);
  }
  if (b.fallen.some((p) => !Number.isFinite(p.hp))) throw Error('Invalid casualty damage');
  if (b.bread.some((i) => b.holes.includes(i))) throw Error('Lost pickup on a collapsed tile');
}

function fightToFinish(initial: Battle) {
  let b = initial;
  const { goal, seed, district } = b.spec;
  const context = goal + ' in district ' + district + ', seed ' + seed;
  try {
    checkBoard(b);
    for (let i = 0; i < 150 && (b.phase === 'enemy' || b.phase === 'player'); i++) {
      b = play(b);
      checkBoard(b);
    }
  } catch (e) {
    throw Error(context + ' on turn ' + b.turn + ' · ' + String(e));
  }
  expect(['lost', 'won'], context).toContain(b.phase);
  return b;
}

describe('Rule the Roost encounter simulations', () => {
  it('can complete each objective and beat each district boss without breaking board invariants', () => {
    const won = new Set<Goal>(),
      bosses = new Set<number>();
    for (let district = 0; district < 6; district++)
      for (const goal of objectives) {
        for (const seed of [38, 101, 206]) {
          const b = fightToFinish(startBattle(encounter(district, goal, seed)));
          if (b.phase === 'won') {
            won.add(goal);
            if (goal === 'boss') bosses.add(district);
          }
        }
      }
    expect(won).toEqual(new Set(objectives));
    expect(bosses).toEqual(new Set([0, 1, 2, 3, 4, 5]));
  });
});

// Exercise the same encounters, losses, recruits and relic choices available to players.
// A few fixed routes allow for difficult draws without enforcing one exact winning line.
function campaign(seed: number, captain = seed % 2, alternate = false) {
  let r = fresh('campaign', captain, 0, seed, '2026-01-01');
  let meta = blank();
  const districts = new Set<number>();
  const rank = [
    'armor',
    'shock',
    'echo',
    'life',
    'queen',
    'crown',
    'haste',
    'rook',
    'knight',
    'fang',
    'clock',
    'blast',
    'heal',
    'clone',
    'bishop',
    'pawn',
    'insurance',
    'jackpot',
    'share',
    'cash',
  ];
  const upgrade: Partial<Record<Kind, string>> = {
    knight: 'stampede',
    bishop: 'oracle',
    rook: 'fortress',
    pawn: 'mimic',
  };
  for (let transitions = 0; transitions < 500; transitions++) {
    if (r.phase === 'victory' || r.phase === 'defeated') break;
    if (r.phase === 'decision') {
      const offered = choices(r);
      const gate = alternate
        ? offered.find((c) => c.district === 6 || c.district === 7 || c.verdict === 1)
        : undefined;
      [r, meta] = decide(r, meta, (gate ?? offered[0]).id);
      continue;
    }
    if (r.phase === 'intro') {
      r = { ...r, phase: 'map' };
      continue;
    }
    if (r.phase === 'ending') {
      r = journey(r);
      continue;
    }
    if (r.phase === 'lost') r = { ...r, phase: 'map', choice: r.step === 12 ? 0 : 1 - r.choice };
    if (r.phase === 'map') {
      r = enter(r);
      continue;
    }
    if (r.phase === 'duel') {
      r = launch(r);
      continue;
    }
    if (r.phase === 'shop' || r.phase === 'loot') {
      const focus = r.squad[1].id;
      const offer = deals(r, focus)
        .filter((o) => !o.blocked && o.cost <= r.crumbs && rank.includes(o.id))
        .sort((a, b) => rank.indexOf(a.id) - rank.indexOf(b.id))[0];
      if (offer) r = buy(r, focus, offer.id);
      if (r.phase === 'shop' || r.phase === 'loot') r = next(r);
      for (const p of r.squad) {
        const target = upgrade[p.kind];
        if (target && canEvolve(p)) r = evolve(r, p.id, target);
      }
      continue;
    }
    if (r.phase !== 'fight' || !r.battle) throw Error('Expected a tactical encounter');
    if (r.draft) {
      const picks = offer(r.battle).slice(0, 3);
      r = lockHand(picks.reduce(chooseRule, r));
      expect(r.battle?.rules).toEqual(picks);
    }
    let encounter = r.battle!;
    districts.add(encounter.spec.district);
    for (const card of ['heal', 'blast'] as const) {
      const index = r.hand.indexOf(card);
      if (index === -1 || (card === 'heal' && r.relics.includes('armor'))) continue;
      const played = useCard(encounter, card);
      if (played !== encounter) {
        encounter = played;
        r = { ...r, hand: r.hand.filter((_, i) => i !== index) };
      }
    }
    [r, meta] = settle({ ...r, battle: fightToFinish(encounter) }, meta);
    // Reload between every encounter, including after boss battles.
    r = JSON.parse(JSON.stringify(r)) as Run;
  }
  expect(['victory', 'defeated']).toContain(r.phase);
  if (r.phase === 'victory') {
    expect(r.wins).toBe(60);
    expect(districts.size).toBe(6);
    expect(meta.clears).toBe(1);
    return true;
  }
  return false;
}

it('can reach the end of a normal campaign through legal play and persisted rewards', () => {
  expect([2, 3, 7, 19].some((seed) => campaign(seed))).toBe(true);
});

// Compare matched deals against the same seats without a hand. Include a mix
// of veteran and novice flocks so pass rates don't depend on a late-game build.
it('keeps drafted missions winnable while preserving counterplay', () => {
  const counts = { base: 0, draft: 0, baseBoss: 0, draftBoss: 0 };
  const seeds = 10;
  for (const goal of objectives)
    for (let d = 0; d < 6; d++)
      for (let i = 0; i < seeds; i++) {
        const spec = encounter(d, goal, 2000 + 110 * d + 10 * objectives.indexOf(goal) + i);
        if (i % 2) {
          spec.relics = [];
          spec.units = spec.units.slice(0, 5);
        }
        const r = launch(fresh('campaign', spec.hero, 0, spec.seed), spec);
        const withRules = lockHand({ ...r, draft: offer(r.battle!).slice(0, 3) });
        for (const variant of ['base', 'draft'] as const) {
          const result = fightToFinish(variant === 'base' ? r.battle! : withRules.battle!);
          if (result.phase === 'won') {
            counts[variant]++;
            if (goal === 'boss') counts[variant === 'base' ? 'baseBoss' : 'draftBoss']++;
          }
        }
      }
  const n = seeds * 6 * objectives.length;
  console.info('Matched tables', n, counts);
  expect(counts.draftBoss).toBeGreaterThan(0);
  expect(counts.draftBoss).toBeLessThan(seeds * 6);
  expect(counts.draft).toBeGreaterThan(counts.base - n * 0.1);
}, 30000);

// Full playtest soak, deliberately opt-in for CI latency. Execute with
// ROOST_SOAK=1 pnpm exec vitest run src/components/Roost/balance.test.ts
it.runIf(import.meta.env.ROOST_SOAK === '1')(
  'plays 10,080 seeded Winter Crown tables across every captain, district and mission',
  () => {
    const records: Record<string, number[]> = {};
    const record = (key: string, win: boolean) => {
      const bucket = records[key] ?? (records[key] = [0, 0]);
      bucket[0] += Number(win);
      bucket[1]++;
    };
    const seen = new Set<string>();
    for (let district = 0; district < 10; district++) {
      for (const goal of objectives)
        for (let i = 0; i < 112; i++) {
          const seed = 100000 + district * 9413 + objectives.indexOf(goal) * 521 + i;
          const spec = encounter(district, goal, seed);
          spec.level = ([0, 1, 2, 3, 4, 5, 1, 3, 3, 4][district] + 1) * 10;
          spec.elite = i % 4 === 0;
          if ((i >> 3) % 2) {
            spec.units = spec.units.slice(0, 5);
            spec.relics = [];
          }
          const run = launch(fresh('campaign', spec.hero, 0, seed), spec);
          const deal = offer(run.battle!);
          expect(new Set(deal).size).toBe(5);
          const picks = [deal[i % 5], deal[(i + 1) % 5], deal[(i + 2 + (Math.floor(i / 5) % 3)) % 5]];
          const ready = lockHand({ ...run, draft: picks });
          expect(ready.battle!.rules).toEqual(picks);
          const result = fightToFinish(ready.battle!);
          const win = result.phase === 'won';
          picks.forEach((rule) => {
            seen.add(rule);
            record('card ' + rule, win);
          });
          for (const group of [
            'all',
            'captain ' + spec.hero,
            'district ' + district,
            goal,
            goal === 'boss' ? 'boss ' + district : 'normal',
            spec.relics.length ? 'veteran' : 'novice',
          ])
            record(group, win);
        }
    }
    console.info('Playtest results', JSON.stringify(records));
    expect(seen.size).toBe(48);
    expect(records.all[1]).toBe(10080);
    for (let d = 0; d < 10; d++) {
      const [won, total] = records['boss ' + d];
      expect(won).toBeGreaterThan(0);
      expect(won).toBeLessThan(total);
    }
  },
  300000,
);

it.runIf(import.meta.env.ROOST_SOAK === '1')(
  'can finish both exclusive routes over a roster of eight captains',
  () => {
    const clears: number[] = [];
    for (let hero = 0; hero < 8; hero++) {
      let won = false;
      for (let seed = 1; seed <= 80; seed++)
        if (campaign(seed, hero, !!(hero % 2))) {
          clears.push(seed);
          won = true;
          break;
        }
      expect(won, 'No winning route found for captain ' + hero).toBe(true);
    }
    console.info('Winning seeds by captain', clears);
  },
  300000,
);
