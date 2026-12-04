import { describe, expect, it } from 'vitest';
import { matchIsLive } from './matchLive';

describe('matchIsLive', () => {
  it('plays on the board, timed or not', () => {
    expect(matchIsLive('game', 'menu', false)).toBe(true);
    expect(matchIsLive('game', 'menu', true)).toBe(true);
  });

  it('a timed match keeps running under Settings', () => {
    expect(matchIsLive('settings', 'game', true)).toBe(true);
  });

  it('an untimed match waits under Settings', () => {
    expect(matchIsLive('settings', 'game', false)).toBe(false);
  });

  it('waits off the board', () => {
    expect(matchIsLive('menu', 'game', true)).toBe(false);
    expect(matchIsLive('settings', 'draft', true)).toBe(false);
  });
});
