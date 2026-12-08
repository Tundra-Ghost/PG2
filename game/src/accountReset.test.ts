import { describe, expect, it } from 'vitest';
import { localResetNames, markResetNotice, registerLocalReset, resetLocalProgress, resetThisBrowser, takeResetNotice } from './accountReset';

function fakeStorage(entries: Record<string, string>): Storage {
  const map = new Map(Object.entries(entries));
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: key => map.get(key) ?? null,
    key: i => [...map.keys()][i] ?? null,
    removeItem: key => void map.delete(key),
    setItem: (key, value) => void map.set(key, String(value)),
  };
}

describe('local account reset', () => {
  it('clears progress, keeps the name, ELO, session and settings', () => {
    const store = fakeStorage({
      'pg2-profile': JSON.stringify({ displayName: 'Coo', elo: 1432, region: 'Europe', matchHistory: [1], stats: {} }),
      'pg2-achievements': '{}',
      'pg2-favorite-modifiers': '[]',
      'pg2-skins': '{}',
      'pg2-progression': '{}',
      'pigeon-chess-replays': '[]',
      'pigeon-chess:story:v1': '{}',
      'pigeon-chess-session': 'token',
      'pg2-settings': '{}',
      'pigeon-chess-puzzles': '[]',
      'pg2-puzzles-solved:u1': '["p1"]',
      'pg2-replays-watched:guest': '["r1"]',
      'pg2-unlock-notices:u1': '{"known":["title:x"],"unseen":[]}',
      'pg2-unlock-notices:guest': '{"known":[],"unseen":[]}',
    });
    expect(resetLocalProgress(store)).toEqual([]);
    // The once-per-player lists go too, so puzzles and replays count again for Stats.
    expect(store.getItem('pg2-puzzles-solved:u1')).toBeNull();
    expect(store.getItem('pg2-replays-watched:guest')).toBeNull();
    // Unlock notices already shown go too, so unlocks earned again toast again.
    expect(store.getItem('pg2-unlock-notices:u1')).toBeNull();
    expect(store.getItem('pg2-unlock-notices:guest')).toBeNull();
    for (const key of ['pg2-profile', 'pg2-achievements', 'pg2-favorite-modifiers', 'pg2-skins', 'pg2-progression', 'pigeon-chess-replays', 'pigeon-chess:story:v1']) {
      expect(store.getItem(key), key).toBeNull();
    }
    expect(store.getItem('pigeon-chess-session')).toBe('token');
    expect(store.getItem('pg2-settings')).toBe('{}');
    expect(store.getItem('pigeon-chess-puzzles')).toBe('[]');
    expect(JSON.parse(store.getItem('pg2-profile-reset')!)).toEqual({ displayName: 'Coo', elo: 1432, region: 'Europe' });
  });

  it('remembers which server reset this browser applied, and signals other tabs', () => {
    const store = fakeStorage({ 'pg2-achievements': '{}' });
    resetThisBrowser('user1', 12345, store);
    expect(store.getItem('pg2-achievements')).toBeNull();
    expect(store.getItem('pg2-reset-seen:user1')).toBe('12345');
    expect(store.getItem('pg2-reset-at')).not.toBeNull();
  });

  it('runs hooks new stores register, and keeps going past a broken one', () => {
    const store = fakeStorage({ 'pg2-mastery': '{}' });
    registerLocalReset('broken', () => {
      throw new Error('boom');
    });
    registerLocalReset('mastery', s => s.removeItem('pg2-mastery'));
    expect(localResetNames()).toEqual(expect.arrayContaining(['profile', 'collection', 'mastery']));
    expect(resetLocalProgress(store)).toEqual(['broken']);
    expect(store.getItem('pg2-mastery')).toBeNull();
  });
});

describe('reset notice (#412)', () => {
  it('is told once after the reload, then forgotten', () => {
    const session = fakeStorage({});
    expect(takeResetNotice(session)).toBeNull();
    markResetNotice('account', session);
    expect(takeResetNotice(session)).toBe('account');
    expect(takeResetNotice(session)).toBeNull();
  });
});
