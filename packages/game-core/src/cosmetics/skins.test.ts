import { describe, expect, it } from 'vitest';
import { DEFAULT_SKINS, normalizeSkins, pieceSetFor, sameSkins, setsInUse, isFullCrayon } from './skins';

describe('normalizeSkins', () => {
  it('keeps known ids', () => {
    expect(normalizeSkins({ pieces: 'pigeon', board: 'park', move: 'feathers' })).toEqual({ pieces: 'pigeon', board: 'park', move: 'feathers' });
  });

  it('falls back to the defaults for unknown, missing or bad values', () => {
    expect(normalizeSkins(null)).toEqual(DEFAULT_SKINS);
    expect(normalizeSkins('pigeon')).toEqual(DEFAULT_SKINS);
    expect(normalizeSkins({ pieces: 'gold', board: 3, move: 'ripple' })).toEqual({ ...DEFAULT_SKINS, move: 'ripple' });
  });

  it('drops extra fields', () => {
    expect(normalizeSkins({ ...DEFAULT_SKINS, price: 5 })).toEqual(DEFAULT_SKINS);
  });

  it('compares choices', () => {
    expect(sameSkins(DEFAULT_SKINS, { ...DEFAULT_SKINS })).toBe(true);
    expect(sameSkins(DEFAULT_SKINS, { ...DEFAULT_SKINS, move: 'ripple' })).toBe(false);
  });

  it('keeps a per-type mix, dropping unknown sets and types and ones equal to the base', () => {
    const choice = normalizeSkins({ pieces: 'classic', board: 'park', move: 'glide', mix: { knight: 'pigeon', pawn: 'classic', queen: 'gold', camel: 'pigeon' } });
    expect(choice.mix).toEqual({ knight: 'pigeon' });
    expect(pieceSetFor(choice, 'knight')).toBe('pigeon');
    expect(pieceSetFor(choice, 'pawn')).toBe('classic');
    expect(pieceSetFor(choice, 'camel')).toBe('classic');
    expect(setsInUse(choice)).toEqual(['classic', 'pigeon']);
    expect(normalizeSkins({ pieces: 'pigeon', mix: 'x' }).mix).toBeUndefined();
    expect(sameSkins(choice, { ...choice, mix: { knight: 'tournament' } })).toBe(false);
    expect(sameSkins(choice, normalizeSkins(choice))).toBe(true);
  });
});

describe('Fridge Worthy', () => {
  it('counts only a whole Crayon set', () => {
    expect(isFullCrayon({ pieces: 'crayon' })).toBe(true);
    expect(isFullCrayon({ pieces: 'crayon', mix: { knight: 'pigeon' } })).toBe(false);
    expect(isFullCrayon({ pieces: 'classic', mix: { king: 'crayon', queen: 'crayon', rook: 'crayon', bishop: 'crayon', knight: 'crayon', pawn: 'crayon' } })).toBe(false);
    expect(isFullCrayon(null)).toBe(false);
  });
});
