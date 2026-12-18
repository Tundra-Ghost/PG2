import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { resetLocalProgress } from '../../accountReset';
import { discover, isTemporary, listenForFinds } from './finds';
import { develop } from './exposures';

const mem = new Map<string, string>();
const store = {
  get length() {
    return mem.size;
  },
  key: (i: number) => [...mem.keys()][i] ?? null,
  setItem: (k: string, v: string) => {
    mem.set(k, v);
  },
  getItem: (k: string) => mem.get(k) ?? null,
  removeItem: (k: string) => {
    mem.delete(k);
  },
  clear: () => mem.clear(),
};
let stop: () => void;
beforeEach(() => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('localStorage', store);
  stop = listenForFinds();
});
afterEach(() => {
  resetLocalProgress(store);
  stop();
  mem.clear();
  vi.unstubAllGlobals();
});

it('keeps early portraits before the ticket and never records a photo', () => {
  expect(develop(1, 2)).toBeUndefined();
  expect(mem.size).toBe(0);
  expect(develop(1, 0)?.id).toBe('gilt');
  expect(develop(1, 0)).toBeUndefined();
  expect(develop(0, 1)?.id).toBe('silver');
  expect(discover('ticket')).toBe(false);
  expect([...mem.values()]).toEqual(['1', '1', '1']);
});

it('isolates each keepsake from other tabs and from the campaign', () => {
  const run = 'pigeon-chess:roost:1';
  store.setItem(run, 'not my save');
  window.dispatchEvent(new Event('pigeon:encore'));
  window.dispatchEvent(new Event('pigeon:nightline'));
  expect(discover('encore')).toBe(false);
  expect(discover('nightline')).toBe(false);
  const key = [...mem.keys()].find((k) => k.endsWith('encore'))!;
  store.removeItem(key);
  window.dispatchEvent(Object.assign(new Event('storage'), { key: 'winter-preview/' + key }));
  expect(discover('encore')).toBe(true);
  expect(store.getItem(run)).toBe('not my save');
  resetLocalProgress(store);
  expect(discover('nightline')).toBe(true);
});
it('keeps the entire mystery playable in memory when storage is denied', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw Error();
    },
    setItem: () => {
      throw Error();
    },
  });
  expect(discover('silver')).toBe(true);
  expect(discover('silver')).toBe(false);
  expect(isTemporary()).toBe(true);
  expect(mem.size).toBe(0);
});

it('files the late edition without touching saves or clearing unrelated papers', () => {
  window.dispatchEvent(new Event('pigeon:extra'));
  expect(discover('extra')).toBe(false);
  for (const k of ['1:sunset', '1:sky', '2:future']) store.setItem('pigeon-chess:post:' + k, '1');
  resetLocalProgress(store);
  expect(store.getItem('pigeon-chess:post:1:sky')).toBeNull();
  expect(store.getItem('pigeon-chess:post:1:sunset')).toBeNull();
  expect(store.getItem('pigeon-chess:post:2:future')).toBe('1');
  expect(discover('extra')).toBe(true);
});

it('resets the guild book even before its first opening without touching later versions', () => {
  discover('mask');
  store.setItem('pigeon-chess:arcana:1:fireline', '1');
  store.setItem('pigeon-chess:arcana:2:future', '1');
  resetLocalProgress(store);
  expect(store.getItem('pigeon-chess:arcana:1:fireline')).toBeNull();
  expect(store.getItem('pigeon-chess:arcana:2:future')).toBe('1');
  expect(discover('mask')).toBe(true);
});
