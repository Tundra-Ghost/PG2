import { expect, it } from 'vitest';
import { previewStore } from './beta';
it('isolates saves, reset and exported keys on the production origin', () => {
  const data = new Map([
    ['pigeon-chess-session', 'stable'],
    ['pg2-profile', 'production'],
  ]);
  const raw: Storage = {
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
    clear: () => data.clear(),
  };
  const beta = previewStore(raw);
  expect(beta.getItem('pigeon-chess-session')).toBeNull();
  beta.setItem('pg2-profile', 'playtest');
  expect(beta.getItem('pg2-profile')).toBe('playtest');
  expect(beta.key(0)).toBe('pg2-profile');
  expect(beta.length).toBe(1);
  beta.clear();
  expect(raw.length).toBe(2);
  expect(raw.getItem('pg2-profile')).toBe('production');
});
