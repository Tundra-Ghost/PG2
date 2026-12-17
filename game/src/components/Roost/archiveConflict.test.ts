import { afterEach, expect, it, vi } from 'vitest';
import { archiveChanged, archiveKey, loadArchive, saveArchive } from './archive';
import { fresh, launch } from './campaign';
import { offer } from './hand';

afterEach(() => vi.unstubAllGlobals());
function storage() {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  return store;
}

it('a different draft in a second tab cannot roll back a newer hand or a cleared archive', () => {
  const store = storage();
  const old = loadArchive();
  const r = launch(fresh('campaign'));
  old.archive.slots.campaign = r;
  expect(saveArchive(old.archive, old.source).status).toBe('saved');
  const [a, b] = [loadArchive(), loadArchive()];
  const [first, second] = offer(r.battle!);
  a.archive.slots.campaign!.draft = [first];
  b.archive.slots.campaign!.draft = [second];
  const result = saveArchive(a.archive, a.source);
  expect(result.status).toBe('saved');
  expect(archiveChanged(b.source)).toBe(true);
  expect(saveArchive(b.archive, b.source).status).toBe('changed');
  expect(loadArchive().archive.slots.campaign!.draft).toEqual([first]);
  const latest = loadArchive();
  store.delete(archiveKey);
  expect(saveArchive(latest.archive, latest.source).status).toBe('changed');
  expect(store.size).toBe(0);
});
it('reports a blocked save separately from a different tab and never removes the previous data', () => {
  const store = storage();
  const before = loadArchive();
  saveArchive(before.archive, before.source);
  const tab = loadArchive();
  tab.archive.slots.campaign = fresh('campaign');
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key),
    setItem: () => {
      throw Error('QuotaExceededError');
    },
  });
  expect(archiveChanged(tab.source)).toBe(false);
  expect(saveArchive(tab.archive, tab.source).status).toBe('failed');
  expect(store.get(archiveKey)).toBe(tab.source);
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw Error('SecurityError');
    },
  });
  expect(loadArchive().blocked).toBe(true);
  expect(archiveChanged(tab.source)).toBe(false);
});
