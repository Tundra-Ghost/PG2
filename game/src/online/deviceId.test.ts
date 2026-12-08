import { describe, expect, it } from 'vitest';
import { DEVICE_KEY, deviceId } from './deviceId';
import { isSaveKey } from '../saveExport';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

describe('device id (Unstoppable same-device check)', () => {
  it('is made once and kept for this browser', () => {
    const store = memory();
    const first = deviceId(store);
    expect(first).toMatch(/^[a-zA-Z0-9-]{8,64}$/);
    expect(deviceId(store)).toBe(first);
  });

  it('gives none when storage is missing or blocked', () => {
    expect(deviceId(undefined)).toBeUndefined();
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => {} };
    expect(deviceId(blocked)).toBeUndefined();
  });

  it('never goes into "Export save"', () => {
    expect(isSaveKey(DEVICE_KEY)).toBe(false);
  });
});
