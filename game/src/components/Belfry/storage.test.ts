import { beforeEach, afterEach, it, vi, expect } from 'vitest';
import { resetLocalProgress } from '../../accountReset';
import { load } from './storage';
import { fresh, finishFilm, move } from './score';
import { square } from './movement';

const mem = new Map<string, string>();
const key = 'pigeon-chess:belfry:1';
const disk = {
  get length() {
    return mem.size;
  },
  key: (i: number) => [...mem.keys()][i] ?? null,
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => {
    mem.set(k, v);
  },
  removeItem: (k: string) => {
    mem.delete(k);
  },
  clear: () => {
    mem.clear();
  },
};
const intro = finishFilm(fresh());
const first = move(intro, square('a4'));
beforeEach(() => {
  vi.stubGlobal('localStorage', disk);
  vi.stubGlobal('window', new EventTarget());
});
afterEach(() => {
  resetLocalProgress(disk);
  mem.clear();
  vi.unstubAllGlobals();
});

it('leaves a newer take and an unrelated campaign untouched when a second window plays', () => {
  mem.set('pigeon-chess:roost:1', 'untouched');
  const a = load(),
    b = load();
  expect(a.save(intro)).toBe('');
  expect(b.save(first)).toContain('another tab');
  expect(load().initial).toEqual(intro);
  expect(a.save(first)).toBe('');
  expect(b.save(fresh())).toContain('another tab');
  expect(load().initial).toEqual(first);
  expect(mem.get('pigeon-chess:roost:1')).toBe('untouched');
});

it('returns to a take on a full disk and respects a newer save when capacity returns', () => {
  const a = load();
  a.save(intro);
  vi.stubGlobal('localStorage', {
    ...disk,
    setItem: () => {
      throw Error('quota');
    },
  });
  expect(a.save(first)).toContain('Storage blocked');
  expect(load().initial).toEqual(first);
  vi.stubGlobal('localStorage', disk);
  const other = move(intro, square('b1'));
  disk.setItem(key, JSON.stringify(other));
  expect(load().initial).toEqual(other);
  expect(a.save(fresh())).toContain('another tab');
  expect(load().initial).toEqual(other);
});
it('starts from a damaged guest recording without touching it before play', () => {
  disk.setItem(key, '#');
  const a = load();
  expect(a.message).toContain('could not be read');
  expect(a.initial).toEqual(fresh());
  expect(mem.get(key)).toBe('#');
  expect(a.save(intro)).toBe('');
  expect(load().initial).toEqual(intro);
});
it('forgets the in-memory take on account reset with blocked storage', () => {
  const fail = () => {
    throw Error('denied');
  };
  vi.stubGlobal('localStorage', { ...disk, getItem: fail, setItem: fail });
  const a = load();
  expect(a.message).toContain('Storage blocked');
  a.save(first);
  expect(load().initial).toEqual(first);
  resetLocalProgress(disk);
  expect(load().initial).toEqual(fresh());
});
