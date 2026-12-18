import { describe, expect, it } from 'vitest';
import { offlineDescription } from './OfflinePlay';

describe('Offline play status', () => {
  const partial = { state: 'partial', total: 100, missing: 15, bytes: 1245000 } as const;

  it('gives the remaining transfer size only when a connection is available', () => {
    expect(offlineDescription(partial, true, false)).toContain('1.3 MB left');
    expect(offlineDescription(partial, false, false)).toMatch(/reconnect/i);
    expect(offlineDescription({ ...partial, bytes: 0 }, true, false)).toContain('remaining game files');
  });

  it('still needs the opening page when the assets have all arrived', () => {
    const assetsSaved = { ...partial, missing: 0, bytes: 0 };
    expect(offlineDescription(assetsSaved, true, false)).toContain('opening page');
    expect(offlineDescription({ ...assetsSaved, state: 'saving' }, true, true)).toContain('Finishing');
    expect(offlineDescription({ ...assetsSaved, state: 'ready' }, false, false)).toContain('without a connection');
  });

  it('gives useful next steps on a failed check and version mismatch', () => {
    expect(offlineDescription({ state: 'failed' }, false, true)).toContain('Reconnect');
    expect(offlineDescription({ state: 'failed' }, true, true)).toContain('free space');
    expect(offlineDescription({ state: 'updating' }, true, false)).toContain('after your match');
  });
});
