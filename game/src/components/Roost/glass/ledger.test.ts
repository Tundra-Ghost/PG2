import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('keeps the key independent of the order, run or availability of storage', async () => {
  vi.stubGlobal('localStorage', undefined);
  const { learn, mend, trail, windows, chords } = await import('./ledger');
  expect(trail()).toBe(0);
  expect(learn('boss')).toBe(0);
  expect(chords(learn('subway'))).toBe(false);
  expect(chords(learn('subway'))).toBe(false);
  expect(chords(learn('chain'))).toBe(false);
  expect(windows(mend(0))).toBe(0);
  expect(chords(learn('material'))).toBe(true);
  expect(windows(mend(4))).toBe(0);
  for (let i = 0; i < 6; i++) {
    expect(windows(mend(i))).toBe(i + 1);
    expect(windows(mend(i))).toBe(i + 1);
  }
  expect(windows(mend(6))).toBe(6);
});

it('persists only earned keys and panes across reloads', async () => {
  const data = new Map([['pg2-glass-aria', 'NaN']]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k),
    setItem: (k: string, v: string) => data.set(k, v),
  });
  const ledger = await import('./ledger');
  expect(ledger.trail()).toBe(0);
  ledger.keys.forEach(ledger.learn);
  ledger.mend(0);
  vi.resetModules();
  const restored = await import('./ledger');
  expect(restored.windows(restored.trail())).toBe(1);
  expect([...data.keys()]).toEqual(['pg2-glass-aria']);
  restored.clearLedger({ removeItem: (key) => data.delete(key) });
  expect(restored.trail()).toBe(0);
  expect(data.size).toBe(0);
});
