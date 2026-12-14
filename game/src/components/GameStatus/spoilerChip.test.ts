import { describe, expect, it } from 'vitest';
import { spoilerChip } from './GameStatus';

const chances = (w: number, b: number, dueWhite = false, dueBlack = false) => ({
  white: { chance: w, due: dueWhite },
  black: { chance: b, due: dueBlack },
});

describe('spoilerChip (#1216)', () => {
  it('names the side that must mark, short on screen and in full for screen readers', () => {
    expect(spoilerChip(chances(15, 10, true), 'white')).toEqual({
      due: true, short: 'Spoiler: White must mark', full: 'Spoiler: White must mark a piece',
    });
    expect(spoilerChip(chances(15, 10, false, true), 'black').short).toBe('Spoiler: Black must mark');
  });

  it('only the side to move can be marking', () => {
    expect(spoilerChip(chances(15, 10, false, true), 'white').due).toBe(false);
  });

  it('shows both chances short, and in full for screen readers', () => {
    expect(spoilerChip(chances(15, 10), 'white')).toEqual({
      due: false, short: 'Spoiler W 15% · B 10%', full: 'Spoiler: White 15%, Black 10%',
    });
  });

  it('keeps the short text to one line at 360 (26 characters or fewer)', () => {
    for (const s of [spoilerChip(chances(100, 100, true), 'white'), spoilerChip(chances(100, 100), 'white')]) {
      expect(s.short.length).toBeLessThanOrEqual(26);
    }
  });
});
