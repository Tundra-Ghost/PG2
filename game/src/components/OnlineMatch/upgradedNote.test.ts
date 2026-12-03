import { describe, expect, it } from 'vitest';
import { upgradedNote } from './OnlineMatch';

describe('Upgraded Cards note in an online draft', () => {
  it('says nothing for ranked games or when nobody turned it on', () => {
    expect(upgradedNote('ranked', { white: true, black: true })).toBeNull();
    expect(upgradedNote('casual', { white: false, black: false })).toBeNull();
    expect(upgradedNote('casual', null)).toBeNull();
  });

  it('says whether Trinkets come in', () => {
    expect(upgradedNote('casual', { white: true, black: true })).toMatch(/both/);
    expect(upgradedNote('casual', { white: true, black: false })).toMatch(/only if you both/);
  });
});
