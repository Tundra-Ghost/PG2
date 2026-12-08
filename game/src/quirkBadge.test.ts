import { describe, expect, it } from 'vitest';
import { emptyProgression, MASTERY_LEVELS } from './gameCoreLite';
import { activeQuirkName, pickQuirk, quirkMenu } from './quirkBadge';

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

describe('switching a Quirk from the Story loadout badge', () => {
  it('offers the card\'s Quirks from Mastery 4, with the active one, and nothing below it or for a card with no Quirks', () => {
    const menu = quirkMenu('MOD-C009', at('MOD-C009', 4, 'quirk:yeet_long_throw'))!;
    expect(menu.active).toBe('quirk:yeet_long_throw');
    expect(menu.options.map(o => o.name)).toEqual(['Long Throw', 'Follow Through', 'Side Arm']);
    expect(quirkMenu('MOD-C009', at('MOD-C009', 3, 'quirk:yeet_long_throw'))).toBeNull();
    expect(quirkMenu('MOD-A001', at('MOD-A001', 5, ''))).toBeNull();
  });

  it('an unpicked card at Mastery 4 has a menu with no active Quirk (the "Pick a Quirk" badge)', () => {
    const save = { ...at('MOD-C009', 4, 'x'), picks: {} };
    expect(quirkMenu('MOD-C009', save)!.active).toBeNull();
  });

  it('a switch is the same pick the Scrapbook makes, and the match uses it', () => {
    const save = at('MOD-C009', 4, 'quirk:yeet_long_throw');
    const next = pickQuirk(save, 'MOD-C009', 'quirk:yeet_side_arm');
    expect(activeQuirkName('MOD-C009', next)).toBe('Side Arm');
    expect(activeQuirkName('MOD-C009', pickQuirk(next, 'MOD-C009', null))).toBeNull();
  });
});
