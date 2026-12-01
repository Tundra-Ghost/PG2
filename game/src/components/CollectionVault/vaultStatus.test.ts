import { describe, expect, it } from 'vitest';
import { vaultStatus } from './vaultStatus';

describe('vaultStatus', () => {
  it('hides build status once every card is playable', () => {
    expect(vaultStatus(100, 100)).toEqual({
      showStatus: false,
      subtitle: 'All 100 modifiers with their full rules. Search, or pick a category.',
    });
  });

  it('shows build status while some cards are design-only', () => {
    const s = vaultStatus(94, 100);
    expect(s.showStatus).toBe(true);
    expect(s.subtitle).toBe('94 of 100 modifiers are playable. The rest are design cards from the modifier bible.');
  });
});
