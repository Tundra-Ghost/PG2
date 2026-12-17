// Opt-in experiments, one Vitest worker. See docs/design/roost-balance.md.
import { players, runCampaign } from './balanceCampaign';
import { it } from 'vitest';
import { encounter, objectives } from './balanceFixtures';
import { moves } from './battle';
import { simulate, type Power, type Style } from './balancePlayer';
import { blank, fresh, hash, launch, settle } from './campaign';
import { combos, offer, lockHand, type Rule } from './hand';
import type { Battle, Spec } from './types';

const enabled = (name: string) => ['all', name].includes(import.meta.env.ROOST_MATCHED);
const run = (name: string, fn: () => void) => it.runIf(enabled(name))('matched ' + name, fn, 600000);
const districtLevels = [10, 20, 30, 40, 50, 60, 20, 40, 40, 50];
function ready(spec: Spec, pick: (cards: Rule[]) => Rule[]) {
  const pending = launch(fresh('campaign', spec.hero, 0, spec.seed, '2026-01-01'), spec);
  const b = lockHand({ ...pending, draft: pick(offer(pending.battle!)) }).battle!;
  if (!b.rules) throw Error('Illegal draft');
  return b;
}

class Summary {
  rows: Record<string, Record<string, number>> = {};
  add(group: string, values: Record<string, number>) {
    const row = (this.rows[group] ??= { n: 0 });
    row.n++;
    for (const [key, value] of Object.entries(values)) row[key] = (row[key] ?? 0) + value;
  }
  log(prefix: string) {
    for (const [name, row] of Object.entries(this.rows)) {
      console.log('MEASURE', JSON.stringify({ group: prefix + '/' + name, ...row }));
    }
  }
}

run('turf', () => {
  const totals = new Summary();
  for (let district = 0; district < 10; district++)
    for (let i = 0; i < 112; i++) {
      const seed = 100000 + district * 9413 + objectives.indexOf('turf') * 521 + i;
      const spec = encounter(district, 'turf', seed);
      spec.level = districtLevels[district];
      spec.elite = i % 4 === 0;
      if ((i >> 3) % 2) {
        spec.units = spec.units.slice(0, 5);
        spec.relics = [];
      }
      const b = ready(spec, (c) => [c[i % 5], c[(i + 1) % 5], c[(i + 2 + (Math.floor(i / 5) % 3)) % 5]]);
      const policies: [Style, Power][] = [
        ['direct', 'first'],
        ['stay', 'first'],
        ['capture', 'first'],
        ['capture', 'aim'],
        ['guard', 'aim'],
      ];
      let base = 0;
      for (const [style, power] of policies) {
        const fit = simulate(b, style, power);
        const { win, b: end, ahead, shuffles, kingLost, margin } = fit;
        if (style === 'direct') base = win;
        const values = {
          win,
          saved: win * (1 - base),
          lost: base * (1 - win),
          ahead,
          flipped: ahead * (1 - win),
          king: Number(kingLost),
          tie: Number(!kingLost && margin === 0),
          behind: Number(!kingLost && margin < 0),
          shuffles,
          kills: end.kills,
          actions: fit.actions,
        };
        const key = style + '-' + power;
        const build = spec.relics.length ? 'veteran' : 'short';
        for (const slice of [
          'all',
          build,
          'board' + b.w,
          'district' + district,
          build + '-' + (spec.level >= 40 ? 'late' : 'early'),
        ])
          totals.add(key + '/' + slice, values);
      }
    }
  totals.log('turf');
});

// Fixed five-bird flock, same offered rules/terrain and deterministic RNG for
// all captains. Veteran changes only equipment and evolutions, never headcount.
// A control player declines every power, including the first turn.
const regular = districtLevels.slice(0, 8);
function sampleSpec(district: number, goal: Spec['goal'], i: number, built: boolean): Spec {
  const seed = hash('matched-v1/' + district + '/' + goal + '/' + i);
  const base = encounter(district, goal, seed);
  base.level = regular[district];
  base.units = base.units.slice(0, 5);
  base.hero = 0;
  // Armor removes Night watch from the eligible pool and rerolls many deals.
  base.relics = base.relics.filter((id) => id !== 'armor');
  if (!built) {
    base.units = base.units.map(({ kind, id }) => ({ id, kind, xp: 0 }));
    base.relics = [];
  }
  return base;
}

const policies = [
  ['direct', 'first'],
  ['capture', 'aim'],
  ['guard', 'aim'],
] as const;

run('captains', () => {
  const totals = new Summary();
  for (const district of regular.keys())
    for (const goal of objectives)
      for (let i = 0; i < 12; i++) {
        const controls = new Map<string, number>();
        let signature = '';
        for (const built of [false, true])
          for (let hero = 0; hero < 8; hero++) {
            const spec = { ...sampleSpec(district, goal, i, built), hero };
            const b = ready(spec, (c) => c.slice(0, 3));
            const key = JSON.stringify([
              b.w,
              b.h,
              b.targets,
              b.rules,
              b.rng,
              b.danger,
              b.holes,
              b.bread,
              b.terrain,
              b.units.map((p) => [p.at, p.kind, p.enemy]),
            ]);
            if (!signature) signature = key;
            if (key !== signature)
              throw Error('Unmatched position ' + spec.seed + ' ' + goal + ' ' + signature + ' ' + key);
            for (const [style, power] of policies) {
              const table = (built ? 'equipped' : 'bare') + '/' + style;
              function record(id: number, p: Power) {
                const fit = simulate(b, style, p);
                if (id === -1) controls.set(table, fit.win);
                const base = controls.get(table)!;
                const values = {
                  win: fit.win,
                  saved: fit.win * (1 - base),
                  lost: base * (1 - fit.win),
                  actions: fit.actions,
                  powers: fit.powers,
                  earned: fit.win * fit.b.earned,
                };
                for (const group of [
                  'all',
                  goal,
                  regular[district] >= 40 ? 'late' : 'early',
                  'd' + district,
                  'w' + b.w,
                ])
                  totals.add(table + '/' + id + '/' + group, values);
              }
              if (hero === 0) record(-1, 'off');
              record(hero, power);
            }
          }
      }
  totals.log('captains');
});

function hands(options: Rule[]) {
  const hands: Rule[][] = [];
  for (let a = 0; a < 3; a++)
    for (let b = a + 1; b < 4; b++)
      for (let c = b + 1; c < 5; c++) hands.push([options[a], options[b], options[c]]);
  return hands;
}
const mean = (a: number[]) => a.reduce((sum, v) => sum + v, 0) / a.length;

// Exact matched contrast. On each deal an offered card appears in 6 legal
// triples and is absent in 4. Never treat these as ten independent samples.
run('cards', () => {
  const totals = new Summary();
  for (const district of regular.keys())
    for (const goal of objectives)
      for (let i = 0; i < 48; i++) {
        const r = cardTable(district, goal, i),
          cards = offer(r.battle!);
        const candidates = hands(cards).map((draft) => {
          const b = lockHand({ ...r, draft }).battle!;
          if (!b.rules) throw Error('Invalid combo');
          return { draft, b, paired: !!combos(draft).length };
        });
        const rankings = new Map<string, number[]>();
        function record(key: string, delta: number) {
          const group = rankings.get(key) ?? [];
          group.push(delta);
          rankings.set(key, group);
        }
        for (const policy of ['capture', 'guard'] as const) {
          const results = candidates.map((option) => {
            const { b, win } = simulate(option.b, policy, 'aim');
            const pay = win ? settle({ ...r, battle: b }, blank())[0].crumbs - r.crumbs : 0;
            return { ...option, win, pay };
          });
          const wins = results.map((x) => x.win);
          const combo = results.filter((x) => x.paired);
          const singles = results.filter((x) => !x.paired);
          const paired = mean(combo.map((x) => x.win)) - mean(singles.map((x) => x.win));
          record('pair', paired);
          for (const group of ['all', goal])
            totals.add(policy + '/' + group, {
              wins: mean(wins),
              paired,
              split: Math.max(...wins) - Math.min(...wins),
              first: wins[0],
              all: Math.min(...wins),
              none: 1 - Math.max(...wins),
            });
          for (const id of cards) {
            const yes = results.filter((x) => x.draft.includes(id)),
              no = results.filter((x) => !x.draft.includes(id));
            const delta = mean(yes.map((x) => x.win)) - mean(no.map((x) => x.win));
            const pay = mean(yes.map((x) => x.pay)) - mean(no.map((x) => x.pay));
            totals.add(policy + '/card/' + id, { delta, pay });
            record(id, delta);
            record('pay-' + id, pay);
          }
        }
        // Collapse both player styles before calculating between-deal spread.
        for (const [key, values] of rankings) {
          const value = mean(values);
          totals.add('mean/' + key, { value, square: value * value });
        }
      }
  totals.log('cards');
});

// Sensitivity model, seconds per interaction. Playback is counted once
// per distinct cinematic. Never extrapolate all runs from a single mean.
function minutes(m: ReturnType<typeof runCampaign>) {
  function pace(
    move: number,
    draft: number,
    loot: number,
    shop: number,
    power: number,
    travel: number,
    upgrade: number,
  ) {
    return (
      (m.scenes +
        0.63 * m.replies +
        0.94 * m.attempts +
        move * m.moves +
        draft * m.attempts +
        loot * m.loot +
        shop * m.shops +
        power * (m.cards + m.powers) +
        travel * (m.attempts + m.shops) +
        upgrade * m.upgrades) /
      60
    );
  }
  return {
    fast: pace(5, 10, 6, 12, 3, 3, 6),
    considered: pace(11, 18, 10, 18, 4, 5, 10),
    deliberate: pace(16, 27, 14, 25, 6, 8, 12),
  };
}
run('itinerary', () => {
  // Same profiles, gate choices, boss initiative and live market in both arms.
  // Compare a player who always takes the left lane and one choosing by goal.
  for (let seed = 4100; seed < 4132; seed++)
    for (let hero = 0; hero < 8; hero++)
      for (const player of ['guard', 'planned'] as const)
        for (const version of ['original', 'fresh'] as const) {
          const metrics = runCampaign(seed, hero, player, 'normal', 'unlimited', version);
          const { aid, probes, ...m } = { ...metrics, ...minutes(metrics) };
          console.log('ITINERARY', JSON.stringify({ seed, hero, player, version, ...m }));
        }
});
run('journey', () => {
  const totals = new Summary();
  for (let seed = 4100; seed < 4132; seed++)
    for (let hero = 0; hero < 8; hero++)
      for (const player of players) {
        const metrics = runCampaign(seed, hero, player);
        const { aid, probes, ...m } = { ...metrics, ...minutes(metrics) };
        for (const group of ['all', 'hero' + hero, 'route' + (seed % 4), hero < 2 ? 'starter' : 'unlock']) {
          const row = player + '/' + group;
          totals.add(row, m);
          if (m.won) totals.add(row + '/completed', m);
        }
        console.log('JOURNEY', JSON.stringify({ seed, hero, player, aid, probes, ...m }));
      }
  totals.log('journey');
});

function cardTable(district: number, goal: Spec['goal'], i: number) {
  const seed = hash('rules-v1/' + district + '/' + goal + '/' + i);
  const hero = (i + district + objectives.indexOf(goal)) % 8;
  const start = fresh('campaign', hero, 0, seed, '2026-01-01');
  if (i % 2) start.squad.push({ kind: 'knight', xp: 0, id: 'p5' }, { kind: 'rook', xp: 0, id: 'p6' });
  const spec: Spec = {
    seed,
    district,
    goal,
    hero,
    units: start.squad,
    relics: [],
    elite: false,
    level: regular[district],
    difficulty: 0,
  };
  return launch(start, spec);
}

// Counterfactual on isolated post-deal snapshots only. Keep every opening
// piece, shield and pickup fixed except the seats of the two new pawns.
// Place each at its same rank, as far from the leader file as possible.
function flank(b: Battle): Battle {
  const units = b.units.map((p) => ({ ...p }));
  const leader = units.find((p) => p.id === b.leader)!;
  const edge = (at: number) => Math.abs((at % b.w) - (leader.at % b.w));
  for (const u of units.filter((p) => p.temp && !p.enemy && p.kind === 'pawn')) {
    const rank = Math.floor(u.at / b.w) * b.w;
    const choices = Array.from({ length: b.w }, (_, i) => rank + i).filter(
      (at) =>
        !b.targets.includes(at) &&
        !b.holes.includes(at) &&
        !b.terrain[at] &&
        !b.bread.includes(at) &&
        !b.danger.includes(at) &&
        b.ban?.[1] !== at &&
        !units.some((q) => q.at === at),
    );
    const best = choices.sort((a, c) => edge(c) - edge(a))[0];
    if (best !== undefined && edge(best) > edge(u.at)) u.at = best;
  }
  return { ...b, units };
}
function mobility(b: Battle) {
  return b.units.filter((p) => !p.enemy && !p.temp).reduce((sum, p) => sum + moves(b, p.at).length, 0);
}

run('hatch', () => {
  const totals = new Summary();
  for (const district of regular.keys())
    for (const goal of objectives)
      for (let i = 0; i < 96; i++) {
        const r = cardTable(district, goal, i),
          cards = offer(r.battle!);
        if (!cards.includes('hatch')) continue;
        const deals = hands(cards).filter((h) => h.includes('hatch'));
        const results = deals.map((draft) => {
          const actual = lockHand({ ...r, draft }).battle!;
          const reversed = lockHand({ ...r, draft: draft.slice().reverse() }).battle!;
          const test = flank(actual);
          const plain = { ...actual, units: actual.units.filter((p) => !p.temp) };
          const before = mobility(actual),
            after = mobility(test),
            base = mobility(plain);
          const order = Number(JSON.stringify(actual.units) !== JSON.stringify(reversed.units));
          const outcomes = (b: Battle) =>
            ['capture', 'guard'].map((style) => simulate(b, style as Style, 'aim').win);
          const a = outcomes(actual),
            c = outcomes(test),
            d = outcomes(plain);
          return {
            actual: mean(a),
            flank: mean(c),
            untouched: mean(d),
            before,
            after,
            base,
            order,
            guard: c[1] - a[1],
            capture: c[0] - a[0],
          };
        });
        const values: Record<string, number> = {};
        for (const key of Object.keys(results[0]) as (keyof (typeof results)[number])[])
          values[key] = mean(results.map((s) => s[key]));
        const delta = values.flank - values.actual;
        for (const group of ['all', goal, 'w' + r.battle!.w, i < 48 ? 'discovery' : 'holdout'])
          totals.add(group, { ...values, delta, square: delta * delta });
      }
  totals.log('hatch');
});

// Same seeds as journey/guard. Do the optional purchases legal at the
// existing stores matter? What if one of each usable card is kept for a boss?
run('economy', () => {
  for (let seed = 4100; seed < 4132; seed++)
    for (let hero = 0; hero < 8; hero++)
      for (const policy of ['reserve', 'stock'] as const) {
        console.log(
          'JOURNEY',
          JSON.stringify({
            seed,
            hero,
            player: policy,
            ...runCampaign(
              seed,
              hero,
              'guard',
              policy === 'stock' ? 'normal' : 'reserve',
              policy === 'stock' ? 'unlimited' : 'single',
            ),
          }),
        );
      }
});

// One optional supply before each boss, tiered by chapter. The probe
// follows guard without buying, pricing each intervention independently.
run('approach', () => {
  for (let seed = 4100; seed < 4132; seed++)
    for (let hero = 0; hero < 8; hero++)
      for (const policy of ['probe', 'power', 'heal', 'blast'] as const) {
        console.log(
          'JOURNEY',
          JSON.stringify({ seed, hero, player: policy, ...runCampaign(seed, hero, 'guard', policy) }),
        );
      }
});

// Isolate stock limits, then test first-boss aid on the capped economy.
run('restock', () => {
  const settings = [
    ['unlimited', 'normal'],
    ['premium', 'normal'],
    ['two', 'normal'],
    ['one', 'normal'],
    ['premium', 'power'],
    ['premium', 'blast'],
  ] as const;
  for (let seed = 4100; seed < 4132; seed++)
    for (let hero = 0; hero < 8; hero++)
      for (const [stock, policy] of settings) {
        const m = runCampaign(seed, hero, 'guard', policy, stock);
        console.log('JOURNEY', JSON.stringify({ seed, hero, player: stock + '-' + policy, ...m }));
      }
});

// Fast policy sanity check before running full sweeps.
run('sample', () => {
  for (const hero of [0, 7]) {
    const baseline = runCampaign(4100, hero, 'guard');
    const probe = runCampaign(4100, hero, 'guard', 'probe');
    const capped = runCampaign(4100, hero, 'guard', 'power', 'premium');
    if (probe.wins !== baseline.wins || probe.moves !== baseline.moves || probe.wallet !== baseline.wallet)
      throw Error('A snapshot experiment mutated the baseline');
    if (capped.wallet < 0 || capped.aid.power > capped.aid.affordable || capped.secondRelics > capped.shops)
      throw Error('Overspent campaign budget');
    console.log('JOURNEY', JSON.stringify({ seed: 4100, hero, player: 'sample', ...capped }));
  }
});
