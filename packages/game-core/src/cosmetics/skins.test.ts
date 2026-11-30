import { describe, expect, it } from 'vitest';
import { DEFAULT_SKINS, normalizeSkins, sameSkins } from './skins';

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
});
