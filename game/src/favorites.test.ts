import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  currentFavorites,
  readFavorites,
  resetFavoritesForTest,
  signInFavorites,
  signOutFavorites,
  toggleFavoriteModifier,
} from './favorites';
import { createProfile, getFavoriteModifiers, recordProfileOnlineMatch } from './profile';

function server(saved: string[]) {
  const api = {
    saved,
    fetch: vi.fn(async () => api.saved),
    save: vi.fn(async (ids: string[]) => (api.saved = ids)),
    merge: vi.fn(async (ids: string[]) => (api.saved = [...new Set([...api.saved, ...ids])])),
  };
  return api;
}

describe('favorite modifiers', () => {
  beforeEach(() => resetFavoritesForTest());

  it('stars and unstars as a guest', () => {
    toggleFavoriteModifier('MOD-A001');
    toggleFavoriteModifier('MOD-A002');
    toggleFavoriteModifier('MOD-A001');
    expect(currentFavorites()).toEqual({ owner: null, ids: ['MOD-A002'], unsent: false });
  });

  it('reads a bad saved copy as empty', () => {
    expect(readFavorites({ getItem: () => '{bad', setItem: () => {} }).ids).toEqual([]);
    expect(readFavorites({ getItem: () => JSON.stringify({ owner: 'x', ids: ['MOD-A001', 'nope'] }), setItem: () => {} })).toEqual({
      owner: 'x',
      ids: ['MOD-A001'],
      unsent: false,
    });
  });

  it("merges a guest's stars into the account on sign-in", async () => {
    toggleFavoriteModifier('MOD-A002');
    const api = server(['MOD-A001']);
    await signInFavorites('gerald', api);
    expect(api.merge).toHaveBeenCalledWith(['MOD-A002']);
    expect(currentFavorites()).toEqual({ owner: 'gerald', ids: ['MOD-A001', 'MOD-A002'], unsent: false });

    // Signed in, a star goes straight up.
    toggleFavoriteModifier('MOD-A001');
    await vi.waitFor(() => expect(api.saved).toEqual(['MOD-A002']));
  });

  it("never merges another account's stars", async () => {
    resetFavoritesForTest({ owner: 'maude', ids: ['MOD-A003'], unsent: true });
    const api = server(['MOD-A001']);
    await signInFavorites('gerald', api);
    expect(api.merge).not.toHaveBeenCalled();
    expect(api.save).not.toHaveBeenCalled();
    expect(currentFavorites().ids).toEqual(['MOD-A001']);
  });

  it('sends stars changed while offline on the next sign-in', async () => {
    resetFavoritesForTest({ owner: 'gerald', ids: ['MOD-A003'], unsent: true });
    const api = server(['MOD-A001']);
    await signInFavorites('gerald', api);
    expect(api.save).toHaveBeenCalledWith(['MOD-A003']);
    expect(currentFavorites()).toEqual({ owner: 'gerald', ids: ['MOD-A003'], unsent: false });
  });

  it('keeps a guest list a guest list when the server is down', async () => {
    toggleFavoriteModifier('MOD-A002');
    const api = { ...server([]), merge: async () => Promise.reject(new Error('down')) };
    await signInFavorites('gerald', api);
    expect(currentFavorites()).toEqual({ owner: null, ids: ['MOD-A002'], unsent: false });
  });

  it('sends saves one at a time, so the server ends on the newest list', async () => {
    const api = server([]);
    await signInFavorites('gerald', api);
    const order: string[][] = [];
    let release = () => {};
    api.save.mockImplementation(async (ids: string[]) => {
      order.push(ids);
      if (order.length === 1) await new Promise<void>(resolve => (release = resolve));
      return (api.saved = ids);
    });
    toggleFavoriteModifier('MOD-A001');
    toggleFavoriteModifier('MOD-A002');
    toggleFavoriteModifier('MOD-A003');
    expect(order).toEqual([['MOD-A001']]);
    release();
    await vi.waitFor(() => expect(api.saved).toEqual(['MOD-A001', 'MOD-A002', 'MOD-A003']));
    expect(order).toHaveLength(2);
    expect(currentFavorites().unsent).toBe(false);
  });

  it("keeps a guest's unstar made during sign-in", async () => {
    toggleFavoriteModifier('MOD-A002');
    const api = server(['MOD-A001']);
    const signingIn = signInFavorites('gerald', api);
    toggleFavoriteModifier('MOD-A002');
    await signingIn;
    expect(currentFavorites().ids).toEqual(['MOD-A001']);
  });

  it('starts an empty guest list on sign-out', async () => {
    await signInFavorites('gerald', server(['MOD-A001']));
    signOutFavorites(true, null);
    expect(currentFavorites()).toEqual({ owner: null, ids: [], unsent: false });
  });
});

describe('most played modifiers', () => {
  beforeEach(() => {
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('counts online games, once each', () => {
    let profile = createProfile({ displayName: 'Gerald' });
    const game = { matchId: 'online:ABCD:g1', opponentName: 'maude', result: 'win' as const, outcome: 'checkmate' as const, moveCount: 20, draftedModifierIds: ['MOD-A002'] };
    profile = recordProfileOnlineMatch(profile, game);
    profile = recordProfileOnlineMatch(profile, game);
    expect(profile.matchHistory).toHaveLength(1);
    expect(profile.stats.modes.online).toEqual({ gamesPlayed: 1, wins: 1, losses: 0, draws: 0 });
    expect(getFavoriteModifiers(profile, 'all')).toEqual(['MOD-A002']);
  });
});
