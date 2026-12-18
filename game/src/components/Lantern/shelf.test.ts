import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { listenForFinds } from '../NightLine/finds';
import { resetLocalProgress } from '../../accountReset';
import { post, readShelf, remember, screenings, temporary } from './shelf';

const data = new Map<string, string>();
const archive = 'pigeon-chess:roost:1';
const store = {
  get length() {
    return data.size;
  },
  key: (n: number) => Array.from(data.keys())[n] ?? null,
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => {
    data.set(k, v);
  },
  removeItem: (k: string) => {
    data.delete(k);
  },
  clear: () => data.clear(),
};
beforeEach(() => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('localStorage', store);
});
afterEach(() => {
  data.clear();
  vi.unstubAllGlobals();
});

it('admits a guest, preserves damaged mail and only accepts district letters', () => {
  const room = () => screenings(readShelf(), post());
  data.set(archive, 'invalid');
  expect(room().next).toBe(8);
  expect(room().open(1)).toBe(false);
  expect(post()).toEqual([]);
  expect(data.get(archive)).toBe('invalid');
  const raw = JSON.stringify({ meta: { letters: [0, 6, '3', 6, 9, -1, 13] } });
  data.set(archive, raw);
  expect(post()).toEqual([0, 6]);
  expect(room().open(0)).toBe(true);
  expect(room().open(9)).toBe(false);
  remember(0, { turns: 4 });
  expect(data.get(archive)).toBe(raw);
  data.delete(archive);
  expect(room().open(0)).toBe(true);
  expect(room().open(6)).toBe(false);
});
it('counts distinct districts separately from the opening and optional threads', () => {
  const room = () => screenings(readShelf(), []);
  remember(8, { thread: true, turns: 3 });
  remember(2, { turns: 18 });
  remember(2, { turns: 9, thread: true });
  remember(2, { turns: 11 });
  remember(4, { turns: 10 });
  expect(readShelf()[2]).toEqual({ turns: 9, thread: true });
  expect(room()).toMatchObject({ knots: 1, shown: 2 });
  expect(room().open(9)).toBe(false);
  remember(7, { turns: 10 });
  expect(room().next).toBe(9);
  remember(9, { turns: 6, replies: 2 });
  remember(9, { replies: 4 });
  expect(readShelf()[9].replies).toBe(6);
  expect(room().next).toBeUndefined();
});
it('clears the case from a session where the theatre never opened', () => {
  const stop = listenForFinds();
  data.set('pigeon-chess:matinee:1:3', '{"turns":9}');
  data.set('pigeon-chess:matinee:1:9', '{"replies":2}');
  expect(readShelf()[3].turns).toBe(9);
  resetLocalProgress(store);
  expect(readShelf()[3]).toEqual({});
  expect(readShelf()[9]).toEqual({});
  stop();
});
it('keeps a screening during a failed write and recovers when storage returns', () => {
  const down = vi.spyOn(store, 'setItem').mockImplementation(() => {
    throw Error('full');
  });
  expect(remember(4, { turns: 9 })[4]).toEqual({ turns: 9 });
  expect(temporary()).toBe(true);
  down.mockRestore();
  expect(remember(4, { thread: true })[4]).toEqual({ turns: 9, thread: true });
  expect(temporary()).toBe(false);
});
