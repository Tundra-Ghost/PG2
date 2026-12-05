import { beforeEach, describe, expect, it, vi } from 'vitest';
import { modifierRegistry, rareNapkinUnlocks, simulateStoryRun, type RunRecord } from '@pigeon-chess/game-core';

const syncStoryRun = vi.fn();
vi.mock('../online/account', () => ({ syncStoryRun: (...args: unknown[]) => syncStoryRun(...args) }));

const { applyRunAction, checkStoryRun, isFirstRun, newRun, readStorySave, writeStorySave } = await import('./storySave');

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });

const issued = (): RunRecord => ({ version: 2, id: 'srv-test', tower: 1, seed: 777, teachingMap: true, bonuses: {}, implemented: modifierRegistry.getAll().map(d => d.id), actions: [] });

describe('server-checked Story runs in the browser', () => {
  beforeEach(() => {
    store.clear();
    syncStoryRun.mockReset();
  });

  it('sends the choices after a match and keeps a friendly note when the server will not pay', async () => {
    const start = newRun(readStorySave(), 1, issued());
    writeStorySave(start);
    const played = simulateStoryRun(start.record!);
    const firstMatch = played.record.actions.findIndex(a => a.t === 'match');
    syncStoryRun.mockResolvedValue({ ok: false, note: 'friendly note' });
    let save = start;
    for (const action of played.record.actions.slice(0, firstMatch + 1)) save = applyRunAction(save, action).save;
    await checkStoryRun();
    expect(syncStoryRun).toHaveBeenCalledWith('srv-test', played.record.actions.slice(0, firstMatch + 1));
    expect(readStorySave().checked).toEqual({ runId: 'srv-test', through: firstMatch + 1, note: 'friendly note' });
    // The run keeps going locally; a closed run is not sent again.
    syncStoryRun.mockClear();
    save = applyRunAction(readStorySave(), played.record.actions[firstMatch + 1]).save;
    expect(save.record!.actions.length).toBe(firstMatch + 2);
    await checkStoryRun();
    expect(syncStoryRun).not.toHaveBeenCalled();
  }, 60_000);

  it('an unreachable server or "try later" decides nothing; local runs are never sent', async () => {
    writeStorySave(newRun(readStorySave(), 1, issued()));
    applyRunAction(readStorySave(), { t: 'abandon' });
    syncStoryRun.mockResolvedValue({ ok: false, note: 'busy', retry: true });
    await checkStoryRun();
    syncStoryRun.mockRejectedValue(new Error('offline'));
    await checkStoryRun();
    expect(readStorySave().checked?.note ?? null).toBeNull();

    store.clear();
    syncStoryRun.mockReset();
    writeStorySave(newRun(readStorySave()));
    applyRunAction(readStorySave(), { t: 'abandon' });
    await checkStoryRun();
    expect(syncStoryRun).not.toHaveBeenCalled();
  });
});

describe('runs that count toward Rare Napkin unlocks', () => {
  beforeEach(() => store.clear());

  it('a run quit before any match is not counted; a run with a match is', () => {
    writeStorySave(newRun(readStorySave()));
    let save = applyRunAction(readStorySave(), { t: 'abandon' }).save;
    expect(save.runsPlayed).toBe(0);
    // runsFinished (teaching map, start tip) still counts it, as before.
    expect(save.runsFinished).toBe(1);
    expect(save.record!.actions).toEqual([{ t: 'abandon' }]);

    // Starting and quitting many runs never unlocks a Rare Napkin.
    for (let i = 0; i < 12; i++) {
      writeStorySave(newRun(readStorySave()));
      save = applyRunAction(readStorySave(), { t: 'abandon' }).save;
    }
    expect(save.runsPlayed).toBe(0);
    expect(rareNapkinUnlocks(save)).toEqual([]);

    // Play up to the first match, then quit: that run counts.
    writeStorySave(newRun(readStorySave()));
    const played = simulateStoryRun(readStorySave().record!);
    const firstMatch = played.record.actions.findIndex(a => a.t === 'match');
    save = readStorySave();
    for (const action of played.record.actions.slice(0, firstMatch + 1)) save = applyRunAction(save, action).save;
    save = applyRunAction(save, { t: 'abandon' }).save;
    expect(save.runsPlayed).toBe(1);
  }, 60_000);
});

describe('first runs per Tower', () => {
  it("Tower 1's first run ever and Tower 2's first run get their first-run content", () => {
    const save = { record: null, prestige: 0, runsFinished: 0, cleared: [], paidRunId: null };
    expect(isFirstRun(save, 1)).toBe(true);
    expect(isFirstRun({ ...save, runsFinished: 2, cleared: [1] }, 1)).toBe(false);
    expect(isFirstRun({ ...save, runsFinished: 2, cleared: [1] }, 2)).toBe(true);
    expect(isFirstRun({ ...save, runsFinished: 3, cleared: [1], towerRuns: { 2: 1 } }, 2)).toBe(false);
    expect(newRun({ ...save, runsFinished: 2, cleared: [1] }, 2).record!.teachingMap).toBe(true);
  });
});
