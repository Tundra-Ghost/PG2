import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetLocalProgress } from '../../accountReset';
import { file, files, sessionOnly } from './ledger';

const values = new Map<string, string>();
const store: Storage = {
  get length() {
    return values.size;
  },
  key: (n) => [...values.keys()][n] ?? null,
  getItem: (k) => values.get(k) ?? null,
  setItem: (k, v) => {
    values.set(k, v);
  },
  clear: () => values.clear(),
  removeItem: (k) => {
    values.delete(k);
  },
};

describe('local press ledger', () => {
  beforeEach(() => {
    values.clear();
    vi.stubGlobal('localStorage', store);
    resetLocalProgress(store);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it('keeps only one presence flag per earned story and skips repeated writes', () => {
    const spy = vi.spyOn(store, 'setItem');
    file(['spike', 'impasse']);
    file(['spike', 'impasse']);
    file(['spike', 'bird']);
    expect(spy).toHaveBeenCalledTimes(3);
    expect([...values]).toEqual([
      ['pigeon-chess:post:1:spike', '1'],
      ['pigeon-chess:post:1:impasse', '1'],
      ['pigeon-chess:post:1:bird', '1'],
    ]);
    expect(files()).toEqual(['bird', 'spike', 'impasse']);
    expect(sessionOnly()).toBe(false);
  });
  it('ignores unrelated, damaged and made-up keys', () => {
    store.setItem('pigeon-chess:post:1:bird', 'true');
    store.setItem('pigeon-chess:post:1:jester', '1');
    store.setItem('pigeon-chess:post:2:echo', '1');
    store.setItem('pigeon-chess:post:1:orange', '1');
    expect(files()).toEqual(['orange']);
  });
  it('still prints if storage is full and releases temporary clippings on reset', () => {
    vi.spyOn(store, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    file(['echo']);
    expect(files()).toEqual(['echo']);
    expect(sessionOnly()).toBe(true);
    resetLocalProgress(store);
    expect(sessionOnly()).toBe(false);
    expect(files()).toEqual([]);
  });
});
