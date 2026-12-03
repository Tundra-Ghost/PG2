import { describe, expect, it } from 'vitest';
import { PROGRESSION_KEY, readProgression, storyClearItems, writeProgression } from './progression';
import { emptyProgression } from './gameCoreLite';

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return { getItem: (key: string) => data[key] ?? null, setItem: (key: string, value: string) => void (data[key] = value), data };
}

describe('progression save in the browser', () => {
  it('reads nothing the first time, then what was written', () => {
    const store = memory();
    expect(readProgression(store)).toBeNull();
    const save = { ...emptyProgression(), found: { 'board:playroom': '2026-12-01T00:00:00.000Z' } };
    writeProgression({ owner: 'gerald', save }, store);
    expect(readProgression(store)).toEqual({ owner: 'gerald', save });
    expect(store.data[PROGRESSION_KEY]).toContain('board:playroom');
  });

  it('turns Tower clears in the Story save into items', () => {
    const store = memory({ 'pigeon-chess:story:v1': JSON.stringify({ cleared: [1] }) });
    expect(storyClearItems(store)).toEqual(expect.arrayContaining(['pieces:crayon', 'board:playroom']));
    expect(storyClearItems(memory())).toEqual([]);
    expect(storyClearItems(memory({ 'pigeon-chess:story:v1': 'junk' }))).toEqual([]);
  });
});
