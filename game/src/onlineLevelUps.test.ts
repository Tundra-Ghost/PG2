import { describe, expect, it } from 'vitest';
import { addGameKey, readGameKeys } from './onlineLevelUps';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

describe('online Card Mastery rows, once per game (#990)', () => {
  it('a game is handled once, even after the screen mounts again', () => {
    const store = memory();
    expect(addGameKey('k', 'ROOM:1', store)).toBe(true);
    expect(addGameKey('k', 'ROOM:1', store)).toBe(false);
    expect(addGameKey('k', 'ROOM:2', store)).toBe(true);
    expect(readGameKeys('k', store)).toEqual(['ROOM:1', 'ROOM:2']);
  });

  it('keeps the newest 30 and survives junk in storage', () => {
    const store = memory();
    for (let i = 0; i < 35; i++) addGameKey('k', `g${i}`, store);
    expect(readGameKeys('k', store)).toHaveLength(30);
    expect(readGameKeys('k', store)[0]).toBe('g5');
    store.setItem('k', '{not json');
    expect(readGameKeys('k', store)).toEqual([]);
  });
});
