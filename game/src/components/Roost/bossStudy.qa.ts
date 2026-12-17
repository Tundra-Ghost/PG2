import { encounter } from './balanceFixtures';
import { simulate } from './balancePlayer';
import { hash } from './campaign';
import { startBattle, applyDraft } from './battle';
import { offer } from './hand';
import type { Relic } from './types';

import { it, afterEach } from 'vitest';
import { runCampaign } from './balanceCampaign';
import { probe, summary } from './bossProbe';

const mode = import.meta.env.ROOST_BOSSES;
afterEach(() => {
  for (const [group, values] of Object.entries(summary)) {
    console.log('TOTAL', JSON.stringify({ group, ...values }));
    delete summary[group];
  }
});
it.runIf(['quick', 'campaign', 'live'].includes(mode))(
  'follows the live market and courier through actual campaigns',
  () => {
    for (let seed = 4100; seed < (mode === 'quick' ? 4101 : mode === 'live' ? 4104 : 4132); seed++)
      for (const hero of [0, 1, 2, 3, 4, 5, 6, 7]) {
        for (const diff of [0, 1, 2, 3])
          for (const tag of ['full', 'single', 'focus']) {
            if (diff > 0 && seed >= 4116) continue;
            if (mode !== 'campaign' && (diff || tag !== 'full')) continue;
            probe.campaignSeed = seed;
            probe.difficulty = diff;
            probe.tag = tag;
            probe.focusBoss = tag === 'focus';
            probe.courier = tag !== 'single';
            const m = runCampaign(seed, hero, 'guard', 'normal', tag === 'single' ? 'single' : 'unlimited');
            if (import.meta.env.ROOST_RAW !== '0')
              console.log('RUN', JSON.stringify({ seed, hero, diff, tag, ...m }));
          }
      }
  },
);

it.runIf(['compare', 'check'].includes(mode))('pairs exact first attempts before spending the next life', () => {
  probe.compare = true;
  probe.courier = true;
  probe.focusBoss = false;
  probe.difficulty = 0;
  probe.tag = 'full';
  for (let seed = 4100; seed < (mode === 'check' ? 4101 : 4132); seed++)
    for (let hero = 0; hero < 8; hero++) {
      probe.campaignSeed = seed;
      const m = runCampaign(seed, hero, 'guard', 'normal', 'unlimited');
      if (import.meta.env.ROOST_RAW !== '0')
        console.log('RUN', JSON.stringify({ seed, hero, diff: 0, tag: probe.tag, ...m }));
    }
});

// Orthogonal corners of the burst engine. The same allies, first three
// cards, opening squares and hero for each row. This includes detours
// independently of the low chance of a real high-difficulty run reaching one.
it.runIf(['builds', 'check', 'stress'].includes(mode))(
  'holds boards fixed while changing haste and Kingslayer',
  () => {
    probe.compare = false;
    probe.focusBoss = true;
    const kits: Record<string, Relic[]> = {
      neutral: [],
      haste: ['haste'],
      fang: ['fang'],
      stack: ['haste', 'fang'],
      chain: ['haste', 'fang', 'shock', 'echo', 'chain'],
    };
    const comparisons =
      mode === 'stress'
        ? { stack: kits.stack, removePenalty: kits.stack, bold: kits.stack, duelist: kits.stack }
        : kits;
    const levels = [10, 20, 30, 40, 50, 60, 20, 40, 40, 50];
    for (let i = 0; i < (mode === 'check' ? 1 : 96); i++)
      for (const [district, level] of levels.entries())
        for (let difficulty = 0; difficulty < 4; difficulty++) {
          const seed = hash('boss-v1/' + district + '/' + i);
          probe.campaignSeed = seed;
          const spec = {
            ...encounter(district, 'boss', seed),
            hero: (i + district) % 8,
            level,
            difficulty,
            courierCharge: true,
          };
          let key = '';
          for (const [name, relics] of Object.entries(comparisons)) {
            const b = startBattle({ ...spec, relics });
            const draft = offer(b).slice(0, 3);
            const opening = JSON.stringify([draft, b.rng, b.danger, b.units, b.holes, b.terrain, b.bread]);
            if (!key) key = opening;
            if (opening !== key) throw Error('Unpaired build ' + seed);
            probe.score = name === 'removePenalty' ? 2 : name === 'bold' || name === 'duelist' ? 4 : 0;
            probe.dodge = name === 'duelist';
            probe.tag = name;
            probe.fight(applyDraft(b, draft), 'guard', 0, simulate);
          }
        }
  },
);

// Full-run follow-up. Wounds, purchases, retries and lost lives can change
// subsequent encounters, unlike the matched single-fight replay above.
it.runIf(mode === 'journey')('checks whether boss variants shift campaign clear rates', () => {
  probe.compare = false;
  probe.focusBoss = false;
  probe.difficulty = 0;
  probe.courier = true;
  const variants = [
    ['step', 0, true],
    ['neutral', 2, false],
    ['both', 2, true],
    ['bold', 4, false],
    ['duelist', 4, true],
  ] as const;
  for (let seed = 4100; seed < 4132; seed++)
    for (let hero = 0; hero < 8; hero++)
      for (const [tag, score, dodge] of variants) {
        probe.campaignSeed = seed;
        probe.tag = tag;
        probe.score = score;
        probe.dodge = dodge;
        const m = runCampaign(seed, hero, 'guard', 'normal', 'unlimited');
        if (import.meta.env.ROOST_RAW !== '0') console.log('RUN', JSON.stringify({ seed, hero, tag, ...m }));
      }
});
