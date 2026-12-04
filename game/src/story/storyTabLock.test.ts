import { afterEach, describe, expect, it, vi } from 'vitest';

/** A fake Web Locks API shared by "tabs" (module copies) in one test. */
function fakeLocks() {
  const held = new Set<string>();
  return {
    request(name: string, _options: { ifAvailable: boolean }, callback: (lock: unknown) => Promise<void> | void) {
      if (held.has(name)) return Promise.resolve(callback(null));
      held.add(name);
      return Promise.resolve(callback({ name })).finally(() => held.delete(name));
    },
  };
}

async function tab() {
  vi.resetModules();
  return import('./storyTabLock');
}

describe('one tab at a time plays the Story match', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('a second tab is refused until the first lets go', async () => {
    vi.stubGlobal('navigator', { locks: fakeLocks() });
    const first = await tab();
    const second = await tab();
    expect(await first.claimStoryMatch()).toBe(true);
    // Claiming again in the same tab is fine.
    expect(await first.claimStoryMatch()).toBe(true);
    expect(await second.claimStoryMatch()).toBe(false);
    first.releaseStoryMatch();
    await Promise.resolve();
    expect(await second.claimStoryMatch()).toBe(true);
    expect(await first.claimStoryMatch()).toBe(false);
  });

  it('every tab may play where the browser has no locks', async () => {
    vi.stubGlobal('navigator', {});
    const first = await tab();
    const second = await tab();
    expect(await first.claimStoryMatch()).toBe(true);
    expect(await second.claimStoryMatch()).toBe(true);
  });
});
