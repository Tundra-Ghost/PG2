import { afterEach, describe, expect, it, vi } from 'vitest';
import { warmHandFont } from './lazyScreens';

describe('warmHandFont', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('resolves with no document (server render, tests)', async () => {
    await expect(warmHandFont()).resolves.toBeUndefined();
  });

  it('resolves when the browser has no font loading API', async () => {
    vi.stubGlobal('document', {});
    await expect(warmHandFont()).resolves.toBeUndefined();
  });

  it('asks for Patrick Hand and swallows a failed load', async () => {
    const load = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('document', { fonts: { load } });
    await expect(warmHandFont()).resolves.toBeUndefined();
    expect(load).toHaveBeenCalledWith('16px "Patrick Hand"');
  });
});
