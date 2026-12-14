import { describe, expect, it } from 'vitest';
import { moveFeedSide } from './feedSide';

describe('Moves and chat feed sides (#315)', () => {
  it('puts the viewer\'s own moves on the player side, whichever colour they play', () => {
    expect(moveFeedSide('black', 'black')).toBe('player');
    expect(moveFeedSide('white', 'black')).toBe('opponent');
    expect(moveFeedSide('white', 'white')).toBe('player');
    expect(moveFeedSide('black', 'white')).toBe('opponent');
  });

  it('a local game with no viewer keeps White on the player side', () => {
    expect(moveFeedSide('white', undefined)).toBe('player');
    expect(moveFeedSide('black', undefined)).toBe('opponent');
  });
});
