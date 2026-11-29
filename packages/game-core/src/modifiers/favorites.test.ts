import { describe, expect, it } from 'vitest';
import { mergeFavorites, normalizeFavorites, toggleFavorite } from './favorites';

describe('favorite modifiers', () => {
  it('keeps known ids once, in order', () => {
    expect(normalizeFavorites(['MOD-A002', 'nope', 'MOD-A001', 'MOD-A002', 7])).toEqual(['MOD-A002', 'MOD-A001']);
    expect(normalizeFavorites('MOD-A001')).toEqual([]);
  });

  it('merges a guest list after the account list', () => {
    expect(mergeFavorites(['MOD-A001'], ['MOD-A002', 'MOD-A001'])).toEqual(['MOD-A001', 'MOD-A002']);
  });

  it('stars and unstars', () => {
    expect(toggleFavorite([], 'MOD-A001')).toEqual(['MOD-A001']);
    expect(toggleFavorite(['MOD-A001', 'MOD-A002'], 'MOD-A001')).toEqual(['MOD-A002']);
    expect(toggleFavorite([], 'bogus')).toEqual([]);
  });
});
