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
