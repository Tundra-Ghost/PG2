import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GOTH_GERALD_ID, canMoveTo, fastForwardRun, modifierRegistry, storyClearRewards, storyMatchSetup, TOWER_5_EPILOGUE, type RunRecord } from '@pigeon-chess/game-core';

/**
 * The first Flock win, end to end on the run save (#298 Tower 5 rewards): the
 * run ends as a clear, Tower 5's items are given, and the epilogue plays once.
 * The playtest bot could not beat the Flock, so this path had no check.
 */

const reportItemsFound = vi.fn();
vi.mock('../progression', () => ({ STORY_PAID_EVENT: 'story-paid', reportItemsFound: (...a: unknown[]) => reportItemsFound(...a), reportStoryDrop: () => undefined }));
const syncStoryRun = vi.fn();
vi.mock('../online/account', () => ({ syncStoryRun: (...a: unknown[]) => syncStoryRun(...a) }));

import type { StorySave } from './storySave';

const { applyRunAction, checkStoryRun, finishStoryMatch, newRun, readStorySave, sessionOf, takeEpilogue, writeStorySave } = await import('./storySave');

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });

/** A save with Towers 1 to 4 cleared and a Tower 5 run at the Flock's door. */
function atTheFlock(issued: RunRecord | null = null): StorySave {
  const base: StorySave = { record: null, prestige: 10, runsFinished: 4, cleared: [1, 2, 3, 4] as (1 | 2 | 3 | 4 | 5)[], towerRuns: { 1: 1, 2: 1, 3: 1, 4: 1 }, paidRunId: null };
  const started = newRun(base, 5, issued);
  let save: StorySave = { ...started, record: fastForwardRun(started.record!, 'boss').record };
  const session = sessionOf(save.record!);
  const boss = session.map.floors.flat().find(n => n.type === 'boss' && canMoveTo(session.map, session.at, n.id))!;
  save = applyRunAction(save, { t: 'go', nodeId: boss.id }).save;
  writeStorySave(save);
  return save;
}

describe('the first Flock win', () => {
  beforeEach(() => {
    store.clear();
    reportItemsFound.mockReset();
    syncStoryRun.mockReset();
    syncStoryRun.mockResolvedValue(null);
  });

  it('the match waiting is the Flock', () => {
    const save = atTheFlock();
    const session = sessionOf(save.record!);
    expect(session.pending.t).toBe('match');
    expect(storyMatchSetup(session, save.record!)?.npc.id).toBe('npc:flock');
  });

  it('ends the run as a clear and gives Tower 5 its rewards and Prestige', () => {
    const before = atTheFlock();
    finishStoryMatch('win');
    const after = readStorySave();
    const session = sessionOf(after.record!);
    expect(session.pending.t).toBe('over');
    expect(session.run.endReason).toBe('bossWon');
    expect(after.cleared).toContain(5);
    expect(after.towerRuns?.[5]).toBe(1);
    expect(after.paidRunId).toBe(before.record!.id);
    expect(after.prestige).toBeGreaterThan(before.prestige);
    // The Tower 5 clear items (The Ink Murmuration, The Sanctum), given once.
    const items = storyClearRewards(5);
    expect(items.length).toBeGreaterThanOrEqual(2);
    // Goth Gerald may come too, for beating the Pigeon Who Was There on the way up.
    const calls = reportItemsFound.mock.calls.map(call => call[0] as string[]);
    expect(calls.filter(ids => ids.some(id => items.includes(id)))).toEqual([items]);
  });

  it('plays the epilogue after that win, once', () => {
    atTheFlock();
    finishStoryMatch('win');
    const won = readStorySave();
    expect(won.epilogueSeen).toBeFalsy();
    const first = takeEpilogue(won, 'npc:flock', 'win');
    expect(first.lines).toBe(TOWER_5_EPILOGUE);
    expect(first.lines.length).toBeGreaterThan(0);
    expect(first.save.epilogueSeen).toBe(true);
    expect(first.save.creditsPending).toBe(true);
    // A later Flock win, a loss, or another boss: no epilogue.
    expect(takeEpilogue(first.save, 'npc:flock', 'win').lines).toEqual([]);
    expect(takeEpilogue(won, 'npc:flock', 'loss').lines).toEqual([]);
    expect(takeEpilogue(won, 'npc:diplomat', 'win').lines).toEqual([]);
  });

  it('a loss to the Flock clears nothing and gives no Tower 5 clear items', () => {
    atTheFlock();
    finishStoryMatch('loss');
    const after = readStorySave();
    expect(after.cleared).not.toContain(5);
    // Only Goth Gerald can come from a lost run (for beating the Pigeon Who Was There on the way).
    const given = reportItemsFound.mock.calls.flatMap(call => call[0] as string[]);
    for (const id of storyClearRewards(5)) expect(given).not.toContain(id);
    expect(given.every(id => id === GOTH_GERALD_ID)).toBe(true);
  });

  it('a server-checked run: clears on the device and plays the epilogue; the server gives the items', async () => {
    const issued: RunRecord = { version: 2, id: 'srv-flock', tower: 5, seed: 4242, teachingMap: false, bonuses: {}, implemented: modifierRegistry.getAll().map(d => d.id), actions: [] };
    atTheFlock(issued);
    finishStoryMatch('win');
    await checkStoryRun();
    const after = readStorySave();
    expect(after.record!.id).toBe('srv-flock');
    expect(after.cleared).toContain(5);
    expect(reportItemsFound).not.toHaveBeenCalled();
    expect(syncStoryRun).toHaveBeenCalledWith('srv-flock', after.record!.actions);
    expect(takeEpilogue(after, 'npc:flock', 'win').lines).toBe(TOWER_5_EPILOGUE);
  });
});
