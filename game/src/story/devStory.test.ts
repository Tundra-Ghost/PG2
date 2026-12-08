import { describe, expect, it, vi } from 'vitest';
import { canMoveTo, replayRun, runFloors, towerFloors, type TowerId } from '@pigeon-chess/game-core';
import { devStorySave, parseDevStoryJump } from './devStory';
import { newRun, type StorySave } from './storySave';

vi.mock('../online/account', () => ({ syncStoryRun: () => undefined }));

const empty: StorySave = { record: null, prestige: 0, runsFinished: 0, cleared: [], paidRunId: null };

describe('dev Story jump', () => {
  it('reads tower, boss and floor from the flag, and ignores anything else', () => {
    expect(parseDevStoryJump('5')).toEqual({ tower: 5, to: 'open' });
    expect(parseDevStoryJump('5:boss')).toEqual({ tower: 5, to: 'boss' });
    expect(parseDevStoryJump('3:7')).toEqual({ tower: 3, to: 7 });
    for (const bad of [null, '', '6', '0:boss', 'boss', '2:x', '1:shop:shop', '1:0:shop']) expect(parseDevStoryJump(bad)).toBeNull();
  });

  it('gives the run the shop with :shop, and a normal dev run has it too now that it is live', () => {
    expect(parseDevStoryJump('1:shop')).toEqual({ tower: 1, to: 'start', shop: true });
    expect(parseDevStoryJump('3:7:shop')).toEqual({ tower: 3, to: 7, shop: true });
    const fresh = devStorySave(empty, { tower: 1, to: 'start', shop: true });
    expect(fresh.record!.napkinPool!.length).toBeGreaterThan(0);
    expect(fresh.record!.actions).toEqual([]);
    const later = devStorySave(empty, { tower: 2, to: 4, shop: true });
    const { session, error } = replayRun(later.record!);
    expect(error).toBeNull();
    expect(session.run.napkins!.length).toBeGreaterThan(0);
    expect(devStorySave(empty, { tower: 1, to: 2 }).record!.napkinPool!.length).toBeGreaterThan(0);
  });

  it('reads the shop jumps', () => {
    expect(parseDevStoryJump('1:roost')).toEqual({ tower: 1, to: 'roost', shop: true });
    expect(parseDevStoryJump('2:cart')).toEqual({ tower: 2, to: 'cart', shop: true });
  });

  it('stops at the Roost or the Bread Cart with the shop on, first run or not', () => {
    const played: StorySave = { ...empty, runsFinished: 1, towerRuns: { 1: 1 } };
    for (const save of [empty, played]) {
      for (const to of ['roost', 'cart'] as const) {
        for (let i = 0; i < 5; i++) {
          const { session, error } = replayRun(devStorySave(save, { tower: 1, to }).record!);
          expect(error).toBeNull();
          expect(session.pending.t).toBe(to);
        }
      }
    }
  });

  it('opens a Tower by clearing the ones before it, with no run', () => {
    const save = devStorySave(empty, { tower: 4, to: 'open' });
    expect(save.cleared).toEqual([1, 2, 3]);
    expect(save.record).toBeNull();
  });

  it('puts a run just before the boss', () => {
    const save = devStorySave(empty, { tower: 5, to: 'boss' });
    expect(save.cleared).toEqual([1, 2, 3, 4]);
    const { session, error } = replayRun(save.record!);
    expect(error).toBeNull();
    expect(session.pending.t).toBe('map');
    expect(session.map.floors.flat().filter(n => canMoveTo(session.map, session.at, n.id)).some(n => n.type === 'boss')).toBe(true);
  });
  it('builds today\'s run: the same map length and run rules as a real new run (Tower 2 has 15 floors)', () => {
    expect(towerFloors(2, true)).toBe(15);
    for (const tower of [2, 3, 4, 5] as TowerId[]) {
      const save = devStorySave(empty, { tower, to: 9 });
      const real = newRun(save, tower).record!;
      const { session, error } = replayRun(save.record!);
      expect(error).toBeNull();
      // The top bar reads "Floor 9/15" on Tower 2, like a run a player starts.
      expect(session.map.floors.length).toBe(towerFloors(tower, true));
      expect(runFloors(session.run)).toBe(replayRun(real).session.map.floors.length);
      expect(session.run.floor).toBe(9);
      for (const key of ['version', 'mapRules', 'offerRules', 'npcQuirks', 'npcLoadouts', 'costs', 'tiers', 'implemented'] as const) {
        expect(save.record![key]).toEqual(real[key]);
      }
    }
  });
});
