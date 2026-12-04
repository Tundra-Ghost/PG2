import { describe, expect, it } from 'vitest';
import { addNewPicks, clearNewPick, readNewPicks } from './newPicks';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

describe('new picks', () => {
  it('keeps each card once and clears one at a time', () => {
    const store = memory();
    addNewPicks(['MOD-C009', 'MOD-A002'], store);
    addNewPicks(['MOD-C009'], store);
    expect(readNewPicks(store)).toEqual(['MOD-C009', 'MOD-A002']);
    clearNewPick('MOD-C009', store);
    expect(readNewPicks(store)).toEqual(['MOD-A002']);
  });

  it('reads junk as empty', () => {
    const store = memory();
    store.setItem('pg2-new-picks', '{"x":1}');
    expect(readNewPicks(store)).toEqual([]);
    expect(readNewPicks(null)).toEqual([]);
  });
});
