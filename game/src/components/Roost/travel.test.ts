import { expect, it } from 'vitest';
import { blank, enter, fresh, route, type Run } from './campaign';
import { chooseRule, lockHand, offer } from './hand';
import { planOpening } from './formation';
import { backup, readBackup, replaceCampaign, maxBytes } from './travel';
import type { Archive } from './archive';

function archive(seed = 9): Archive {
  const checkpoint = fresh('campaign', 0, 0, seed);
  const fight = enter({ ...checkpoint, phase: 'map' });
  const [one, two] = offer(fight.battle!);
  const campaign = planOpening(chooseRule(chooseRule(fight, one), two), ['p1', 'p2']);
  return { version: 2, checkpoint, slots: { campaign }, meta: blank() };
}

it('restores material damage and the express cooldown without upgrading open legacy tables', () => {
  const a = archive();
  const b = a.slots.campaign!.battle!;
  expect(b.spec.material).toBe(true);
  b.turn = 4;
  b.lastTrain = 3;
  b.fx = [{ type: 'strike', at: 3, impact: 6 }];
  expect(readBackup(backup(a)).campaign!.battle).toEqual(b);
  b.lastTrain = 5;
  expect(() => backup(a)).toThrow();
  delete b.spec.material;
  delete b.lastTrain;
  delete b.fx[0].impact;
  const old = readBackup(backup(a)).campaign!.battle!;
  expect(old.spec.material).toBeUndefined();
  expect(old.lastTrain).toBeUndefined();
  expect(old.fx).toEqual(b.fx);
});

it('keeps the Thunderclap deal in force when a table opened', () => {
  const a = archive();
  const spec = a.slots.campaign!.battle!.spec;
  expect(spec.crossfire).toBe(true);
  expect(readBackup(backup(a)).campaign!.battle!.spec.crossfire).toBe(true);
  delete spec.crossfire;
  expect(readBackup(backup(a)).campaign!.battle!.spec.crossfire).toBeUndefined();
});

it('travels with the exact opening, partial hand, charge state and checkpoint', () => {
  const a = archive(),
    r = a.slots.campaign!;
  r.minutesSpent = [2];
  r.winter!.chargedDistricts = [2];
  a.slots.daily = fresh('daily');
  a.meta.daily = 'daily-only';
  a.previous = { campaign: archive(18).slots.campaign! };
  const raw = backup(a);
  expect(raw).not.toContain('daily');
  expect(raw).not.toContain('previous');
  const data = readBackup(raw);
  expect(data.campaign).toEqual(r);
  expect(data.campaign.draft).toHaveLength(2);
  expect(data.campaign.battle?.openingSwap).toEqual(['p1', 'p2']);
  expect(data.checkpoint).toEqual(a.checkpoint);
  expect(offer(data.campaign.battle!)).toEqual(offer(r.battle!));
});

it('preserves a whole-turn rewind and its pre-spend hand without recursive snapshots', () => {
  const a = archive();
  const before = a.slots.campaign!;
  const r = lockHand(chooseRule(before, offer(before.battle!)[2]));
  a.slots.campaign = {
    ...r,
    hand: [],
    lastTurn: { battle: r.battle!, hand: r.hand },
    battle: { ...r.battle!, phase: 'lost' },
  };
  expect(readBackup(backup(a)).campaign).toEqual(a.slots.campaign);
});

it('allows kingless Frenzy and Survival but rejects a missing king in a normal battle', () => {
  for (const goal of ['frenzy', 'survive', 'heist'] as const) {
    const a = archive();
    let r = a.checkpoint!;
    const steps = route(r);
    const step = steps.findIndex((xs) => xs.some((s) => s.kind === goal));
    expect(step).toBeGreaterThanOrEqual(0);
    r = enter({
      ...r,
      phase: 'map',
      step,
      path: Array(step).fill(0),
      choice: steps[step].findIndex((s) => s.kind === goal),
    });
    r.battle!.units = r.battle!.units.filter((u) => u.kind !== 'king');
    a.slots.campaign = r;
    if (goal === 'heist') expect(() => backup(a)).toThrow();
    else expect(readBackup(backup(a)).campaign).toEqual(r);
  }
});

it('restores a slot with one level of undo and merges unlocks without doubling progress', () => {
  const local = archive(),
    traveller = archive(22);
  local.slots.daily = fresh('daily');
  local.slots.endless = fresh('endless');
  local.meta = { ...blank(), roster: [0, 1, 3], daily: 'keep', feathers: 51, seen: ['hero-0'], wins: 9 };
  traveller.meta = {
    ...blank(),
    roster: [0, 1, 4],
    daily: 'skip',
    feathers: 21,
    seen: ['arrival-0'],
    wins: 12,
  };
  const data = readBackup(backup(traveller));
  const restored = replaceCampaign(local, data);
  expect(restored.slots).toEqual({ ...local.slots, campaign: traveller.slots.campaign });
  expect(restored.checkpoint).toEqual(traveller.checkpoint);
  expect(restored.meta).toMatchObject({
    roster: [0, 1, 3, 4],
    daily: 'keep',
    feathers: 51,
    seen: ['hero-0', 'arrival-0'],
    wins: 12,
  });
  expect(replaceCampaign(restored, data).meta).toEqual(restored.meta);
  const undone = replaceCampaign(restored, restored.previous!);
  expect(undone.slots).toEqual(local.slots);
  expect(undone.checkpoint).toEqual(local.checkpoint);
  expect(undone.previous?.campaign).toEqual(restored.slots.campaign);
});

it('rejects malformed and incompatible files and invalid board references before replacing anything', () => {
  const raw = backup(archive());
  for (const f of ['{}', 'null', '{', ' '.repeat(maxBytes + 1)]) expect(() => readBackup(f)).toThrow();
  const tamper: Array<(r: Run) => void> = [
    (r) => (r.mode = 'daily'),
    (r) => (r.chapter = 6),
    (r) => (r.hero = -1),
    (r) => (r.battle!.spec.goal = 'boss'),
    (r) => (r.battle!.units[0].at = r.battle!.units[1].at),
    (r) => (r.battle!.units[0].at = 64),
    (r) => (r.draft = [r.draft![0], r.draft![0]]),
    (r) => (r.squad[1].evo = 'constructor'),
    (r) => (r.winter!.route[0] = 3),
    (r) => (r.choice = 5),
    (r) => (r.battle!.units[0].kind = 'rook'),
    (r) => (r.cinema = { index: 0, beat: 23 }),
  ];
  for (const change of tamper) {
    const input = JSON.parse(raw);
    change(input.campaign);
    expect(() => readBackup(JSON.stringify(input)), String(change)).toThrow();
  }
  for (const extra of [{ revision: 2 }, { auth: {} }, { progress: { roster: [0] } }]) {
    expect(() => readBackup(JSON.stringify({ ...JSON.parse(raw), ...extra }))).toThrow();
  }
});

it('preserves the flag victory rule at the table where the player learned it', () => {
  const a = archive();
  const run = a.slots.campaign!;
  const path = route(run);
  const step = path.findIndex(row => row.some(n => n.kind === 'turf'));
  const choice = path[step].findIndex(n => n.kind === 'turf');
  const table = enter({ ...a.checkpoint!, phase: 'map', step, choice, path: Array(step).fill(0) });
  a.slots.campaign = table;
  expect(table.battle!.spec.flagRush).toBe(true);
  expect(readBackup(backup(a)).campaign.battle?.spec.flagRush).toBe(true);
  delete table.battle!.spec.flagRush;
  expect(readBackup(backup(a)).campaign.battle?.spec.flagRush).toBeUndefined();
});
