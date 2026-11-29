import { describe, expect, it } from 'vitest';
import { MAX_PINS, readPins, togglePin, writePins } from './achievementPins';

describe('achievement pins', () => {
  it('pins up to 3 and unpins', () => {
    let pins: string[] = [];
    for (const id of ['a', 'b', 'c', 'd']) pins = togglePin(pins, id);
    expect(pins).toEqual(['a', 'b', 'c']);
    expect(pins).toHaveLength(MAX_PINS);
    expect(togglePin(pins, 'b')).toEqual(['a', 'c']);
  });

  it('saves and reads back, ignoring junk', () => {
    const saved = new Map<string, string>();
    const store = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) };
    expect(readPins(store)).toEqual([]);
    writePins(['x', 'y'], store);
    expect(readPins(store)).toEqual(['x', 'y']);
    saved.set('pg2-achievement-pins', 'nope');
    expect(readPins(store)).toEqual([]);
  });
});
