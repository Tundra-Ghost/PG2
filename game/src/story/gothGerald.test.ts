import { beforeEach, describe, expect, it, vi } from 'vitest';

const reportItemsFound = vi.fn();
vi.mock('../progression', () => ({ STORY_PAID_EVENT: 'story-paid', reportItemsFound: (...a: unknown[]) => reportItemsFound(...a), reportStoryDrop: () => undefined }));
vi.mock('../online/account', () => ({ syncStoryRun: () => undefined }));

// The run ends on this choice, with or without the Pigeon Who Was There beaten.
let flags: string[] = [];
vi.mock('@pigeon-chess/game-core', async importOriginal => {
  const real = await importOriginal<typeof import('@pigeon-chess/game-core')>();
  return {
    ...real,
    replayRun: () => ({ session: { pending: { t: 'map' }, run: { flags: [] } }, applied: 0, error: null }),
    stepRun: () => ({ session: { pending: { t: 'over' }, run: { ...real.newSession({ tower: 5, seed: 1, teachingMap: false, bonuses: {} }, { implemented: new Set() }).run, status: 'lost', endReason: 'lost', flags } }, error: null }),
  };
});

const { applyRunAction } = await import('./storySave');
const { GOTH_GERALD_ID, WAS_THERE_WON_FLAG } = await import('@pigeon-chess/game-core');

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });

const save = (id: string) => ({ record: { version: 2 as const, id, tower: 5 as const, seed: 1, teachingMap: false, bonuses: {}, implemented: [], actions: [] }, prestige: 0, runsFinished: 0, cleared: [], paidRunId: null });

describe('Goth Gerald from a local run (tower-5.md section 11)', () => {
  beforeEach(() => {
    store.clear();
    reportItemsFound.mockReset();
  });

  it('a local run that beat the Pigeon Who Was There gives it when the run ends', () => {
    flags = [WAS_THERE_WON_FLAG];
    applyRunAction(save('run-a'), { t: 'leave' });
    expect(reportItemsFound).toHaveBeenCalledWith([GOTH_GERALD_ID]);
  });

  it('not without the win, and never for a server-checked run (the server gives it)', () => {
    flags = [];
    applyRunAction(save('run-b'), { t: 'leave' });
    flags = [WAS_THERE_WON_FLAG];
    applyRunAction(save('srv-c'), { t: 'leave' });
    expect(reportItemsFound).not.toHaveBeenCalledWith([GOTH_GERALD_ID]);
  });
});
