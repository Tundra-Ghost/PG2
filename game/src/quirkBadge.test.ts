import { describe, expect, it } from 'vitest';
import { emptyProgression, MASTERY_LEVELS } from './gameCoreLite';
import { activeQuirkName } from './quirkBadge';

const at = (card: string, level: number, quirk: string) => ({
  ...emptyProgression(),
  mastery: { ...emptyProgression().mastery, cards: { [card]: { xp: MASTERY_LEVELS[level - 1], day: '', dayXp: 0 } } },
  picks: { [card]: { quirk } },
});

describe('Story loadout Quirk badge', () => {
  it('names a picked Quirk once Mastery 4 unlocks it', () => {
    expect(activeQuirkName('MOD-C009', at('MOD-C009', 4, 'quirk:yeet_long_throw'))).toBe('Long Throw');
  });

  it('shows nothing below Mastery 4, for a Quirk not ready yet, or for an unpicked card', () => {
    expect(activeQuirkName('MOD-C009', at('MOD-C009', 3, 'quirk:yeet_long_throw'))).toBeNull();
    expect(activeQuirkName('MOD-D009', at('MOD-D009', 5, 'quirk:cloak_short'))).toBeNull();
    expect(activeQuirkName('MOD-A002', at('MOD-C009', 5, 'quirk:yeet_long_throw'))).toBeNull();
  });
});
