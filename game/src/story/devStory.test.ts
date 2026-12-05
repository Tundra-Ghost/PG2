import { describe, expect, it, vi } from 'vitest';
import { canMoveTo, replayRun } from '@pigeon-chess/game-core';
import { devStorySave, parseDevStoryJump } from './devStory';
import type { StorySave } from './storySave';

vi.mock('../online/account', () => ({ syncStoryRun: () => undefined }));

const empty: StorySave = { record: null, prestige: 0, runsFinished: 0, cleared: [], paidRunId: null };

describe('dev Story jump', () => {
  it('reads tower, boss and floor from the flag, and ignores anything else', () => {
    expect(parseDevStoryJump('5')).toEqual({ tower: 5, to: 'open' });
    expect(parseDevStoryJump('5:boss')).toEqual({ tower: 5, to: 'boss' });
    expect(parseDevStoryJump('3:7')).toEqual({ tower: 3, to: 7 });
    for (const bad of [null, '', '6', '0:boss', 'boss', '2:x']) expect(parseDevStoryJump(bad)).toBeNull();
  });

  it('reads the shop jumps', () => {
    expect(parseDevStoryJump('1:roost')).toEqual({ tower: 1, to: 'roost' });
    expect(parseDevStoryJump('2:cart')).toEqual({ tower: 2, to: 'cart' });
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
});
