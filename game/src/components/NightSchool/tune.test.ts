import { describe, expect, it } from 'vitest';
import { opening, playKey } from './tune';
import { keyboard } from './bells';

function enter(keys: string[], graduated = false) {
  let result = { phrase: [] as string[], complete: false, echo: false };
  for (const note of keys) result = playKey(result.phrase, note, graduated);
  return result;
}

describe('Music box', () => {
  it('has five distinct keys and awards only the whole phrase', () => {
    expect(new Set(opening).size).toBe(5);
    expect(keyboard.map((key) => key.note[0]).join('')).toBe('cdefa');
    expect(enter(opening)).toEqual({ phrase: opening, complete: true, echo: false });
    expect(enter(opening.slice(0, -1)).complete).toBe(false);
    expect(enter([opening[1]])).toEqual({ phrase: [], complete: false, echo: false });
  });

  it('never requires a manual reset after a stray note or a repeat', () => {
    expect(enter([...opening.slice(0, 4), ...opening]).complete).toBe(true);
    expect(enter(['c7', ...opening]).complete).toBe(true);
    expect(enter([opening[0], ...opening]).complete).toBe(true);
  });

  it('saves the second performance for those who have played the finale', () => {
    const backwards = [...opening].reverse();
    expect(enter(backwards).complete).toBe(false);
    expect(enter(backwards, true)).toEqual({ phrase: backwards, complete: true, echo: true });
    expect(enter([...backwards.slice(0, 2), ...opening], true).echo).toBe(false);
  });
});
