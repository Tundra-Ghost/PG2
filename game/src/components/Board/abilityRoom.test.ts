import { describe, expect, it } from 'vitest';
import { leavesAbilityRoom } from './abilityRoom';

describe('room for the ability bar (#951)', () => {
  it('is kept while the bar shows and after it goes (a lesson step solved)', () => {
    expect(leavesAbilityRoom(true, false, false, false)).toBe(true);
    expect(leavesAbilityRoom(true, true, false, true)).toBe(true);
  });

  it('is there from the start on a screen that reserves it (a lesson\'s talk, a teammate\'s turn)', () => {
    expect(leavesAbilityRoom(true, true, true, false)).toBe(true);
  });

  it('is never taken by a show-only board (a replay) or a game with no abilities', () => {
    expect(leavesAbilityRoom(true, true, false, false)).toBe(false);
    expect(leavesAbilityRoom(false, false, true, false)).toBe(false);
  });
});
