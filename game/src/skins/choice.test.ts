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

  it('a failed fetch never lets a later pick overwrite the account', async () => {
    const api = server(PIGEON);
    api.fetch.mockRejectedValueOnce(new Error('offline'));
    await signInSkins('gerald', api);
    setSkinChoice({ move: 'ripple' });
    expect(api.save).not.toHaveBeenCalled();
    expect(currentSkins().unsent).toBe(false);
    await signInSkins('gerald', api);
    expect(currentSkins().choice).toEqual(PIGEON);
    expect(api.save).not.toHaveBeenCalled();
  });

  it('a stale sign-in does nothing when its fetch returns', async () => {
    const api = server(PIGEON);
    const session = { stale: false };
    const pending = signInSkins('gerald', api, session);
    session.stale = true;
    await pending;
    setSkinChoice({ move: 'ripple' });
    expect(api.save).not.toHaveBeenCalled();
  });

  it('sends one pick at a time, then the latest', async () => {
    const api = server(null);
    await signInSkins('gerald', api);
    await Promise.resolve();
    await Promise.resolve();
    api.save.mockClear();
    let release!: () => void;
    api.save.mockImplementationOnce(() => new Promise<SkinChoice>(resolve => (release = () => resolve(api.saved!))));
    setSkinChoice({ pieces: 'tournament' });
    setSkinChoice({ pieces: 'pigeon' });
    expect(api.save).toHaveBeenCalledTimes(1);
    release();
    await vi.waitFor(() => expect(api.save).toHaveBeenCalledTimes(2));
    expect(api.save).toHaveBeenLastCalledWith({ ...DEFAULT_SKINS, pieces: 'pigeon' });
  });

  it('retries a failed send while signed in', async () => {
    vi.useFakeTimers();
    try {
      const api = server(DEFAULT_SKINS);
      await signInSkins('gerald', api);
      api.save.mockRejectedValueOnce(new Error('offline'));
      setSkinChoice({ board: 'walnut' });
      await vi.advanceTimersByTimeAsync(0);
      expect(currentSkins().unsent).toBe(true);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(api.save).toHaveBeenCalledTimes(2);
      expect(currentSkins().unsent).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
