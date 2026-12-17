import { expect, it, vi } from 'vitest';
import { makeLog, prefix } from './ledger';

it('saves per-frequency stamps from two tabs without clobbering a save or duplicating notices', () => {
  const db = new Map([['pigeon-chess:roost:1', 'keep']]);
  const store = {
    getItem: (key: string) => db.get(key) ?? null,
    setItem: vi.fn((key: string, val: string) => {
      db.set(key, val);
    }),
  };
  const a = makeLog(() => store),
    b = makeLog(() => store);
  const handler = vi.fn(),
    off = a.subscribe(handler);
  const initial = a.read();
  b.read();
  a.add('smuggler', 'molt');
  a.add('smuggler');
  expect(initial.size).toBe(0);
  expect(handler).toHaveBeenCalledTimes(1);
  off();
  b.add('short');
  a.refresh();
  b.refresh();
  expect(a.read()).toEqual(new Set(['smuggler', 'molt', 'short']));
  expect(a.read()).toEqual(b.read());
  expect(handler).toHaveBeenCalledTimes(1);
  expect(store.setItem).toHaveBeenCalledTimes(3);
  expect(db.get('pigeon-chess:roost:1')).toBe('keep');
  expect(db.get(prefix + 'short')).toBe('1');
  expect(a.temporary()).toBe(false);
});
it('keeps a session-only set while browser storage is blocked and can reset it', () => {
  const a = makeLog(() => {
    throw new Error('blocked');
  });
  a.add('relay', 'molt', 'aerial');
  expect(a.temporary()).toBe(true);
  expect(a.read()).toEqual(new Set(['molt', 'relay', 'aerial']));
  a.reset();
  expect(a.read().size).toBe(0);
  expect(a.temporary()).toBe(false);
});
