import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SKINS, type SkinChoice } from '../gameCoreLite';
import { currentSkins, resetSkinsForTest, setSkinChoice, signInSkins, signOutSkins } from './choice';

function server(saved: SkinChoice | null) {
  const api = {
    saved: saved as SkinChoice | null,
    fetch: vi.fn(async () => api.saved),
    save: vi.fn(async (choice: SkinChoice) => (api.saved = choice)),
  };
  return api;
}

const PIGEON: SkinChoice = { pieces: 'pigeon', board: 'park', move: 'feathers' };

describe('skin choice', () => {
  beforeEach(() => resetSkinsForTest());

  it('a guest picks packs locally, and unknown ids are ignored', () => {
    setSkinChoice({ pieces: 'pigeon' });
    setSkinChoice({ board: 'gold' as never });
    expect(currentSkins()).toEqual({ owner: null, choice: { ...DEFAULT_SKINS, pieces: 'pigeon' }, unsent: false });
  });

  it("signing in takes the account's saved packs", async () => {
    setSkinChoice({ move: 'ripple' });
    const api = server(PIGEON);
    await signInSkins('gerald', api);
    expect(currentSkins()).toEqual({ owner: 'gerald', choice: PIGEON, unsent: false });
    expect(api.save).not.toHaveBeenCalled();
  });

  it("an account with no packs saved takes this browser's", async () => {
    setSkinChoice({ move: 'ripple' });
    const api = server(null);
    await signInSkins('gerald', api);
    expect(api.save).toHaveBeenCalledWith({ ...DEFAULT_SKINS, move: 'ripple' });
  });

  it('changes while signed in go to the account', async () => {
    const api = server(null);
    await signInSkins('gerald', api);
    setSkinChoice({ pieces: 'tournament' });
    expect(api.save).toHaveBeenLastCalledWith({ ...DEFAULT_SKINS, pieces: 'tournament' });
    await Promise.resolve();
    await Promise.resolve();
    expect(currentSkins().unsent).toBe(false);
  });

  it("an unsent change is sent on the next sign-in instead of taking the server's", async () => {
    resetSkinsForTest({ owner: 'gerald', choice: PIGEON, unsent: true });
    const api = server(DEFAULT_SKINS);
    await signInSkins('gerald', api);
    expect(api.fetch).not.toHaveBeenCalled();
    expect(api.save).toHaveBeenCalledWith(PIGEON);
  });

  it("another account's packs are not carried over", async () => {
    resetSkinsForTest({ owner: 'margaret', choice: PIGEON, unsent: false });
    await signInSkins('gerald', server(null));
    expect(currentSkins().choice).toEqual(DEFAULT_SKINS);
  });

  it('signing out keeps the looks as a guest', async () => {
    await signInSkins('gerald', server(PIGEON));
    signOutSkins();
    expect(currentSkins()).toEqual({ owner: null, choice: PIGEON, unsent: false });
  });
});
