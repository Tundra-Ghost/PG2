import { describe, expect, it } from 'vitest';
import { ASCII_FRAMES, ASCII_ROWS } from './asciiArt';
import { asciiTones, isAsciiSet, phosphorBand } from './asciiCanvas';
import { PIECE_SETS, boardSkinsFor, phosphorScreen } from './packs';

describe('Phosphor Set', () => {
  it('is drawn like the ASCII Set, with three colour bands a side', () => {
    expect(isAsciiSet('phosphor')).toBe(true);
    expect(isAsciiSet('classic')).toBe(false);
    for (const side of ['white', 'black'] as const) expect(PIECE_SETS.phosphor.palette[side].phosphor).toHaveLength(3);
    // Each band gives its own tones.
    expect(asciiTones('black', 'phosphor', 0)).not.toEqual(asciiTones('black', 'phosphor', 2));
  });

  it('rolls every row through all three bands over one loop', () => {
    for (let row = 0; row < ASCII_ROWS; row++) {
      const seen = new Set(Array.from({ length: ASCII_FRAMES }, (_, f) => phosphorBand(row, f, 3)));
      expect(seen.size).toBe(3);
    }
  });

  it('puts the scanline on the Terminal board only when Phosphor pieces are in play', () => {
    const base = { pieces: 'phosphor' as const, move: 'glide' as const };
    expect(phosphorScreen(boardSkinsFor({ ...base, board: 'terminal' }))).toBe(true);
    expect(phosphorScreen(boardSkinsFor({ ...base, board: 'harbour' }))).toBe(false);
    expect(phosphorScreen(boardSkinsFor({ pieces: 'ascii', move: 'glide', board: 'terminal' }))).toBe(false);
    expect(phosphorScreen(boardSkinsFor({ pieces: 'classic', move: 'glide', board: 'terminal', mix: { queen: 'phosphor' } }))).toBe(true);
  });
});
