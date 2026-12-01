import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { modifierRegistry } from '../modifiers/registry';
import { lockedPicks, loadoutBlocker, loadoutOptions, loadoutPointsLeft, validateLoadoutPicks, type LoadoutDraftInput } from './loadout';
import { TOWERS } from './towers';

const implemented = new Set(modifierRegistry.getAll().map(def => def.id));
const BLESS_YOU = MODIFIER_IDS.blessYou;
const LAVA = MODIFIER_IDS.floorIsLava; // shared, 3 pts
const VENT = MODIFIER_IDS.ventTiles; // A, 2 pts
const MONUMENT = MODIFIER_IDS.monumentToGerald; // A, 1 pt
const SWIPE = MODIFIER_IDS.retaliatorySwipe; // C, 2 pts
const BREAD = MODIFIER_IDS.holdMyBread; // C, 2 pts
const CRAB = MODIFIER_IDS.crabRave; // E, 3 pts
const PORTALS = MODIFIER_IDS.thinkingWithPortals; // clashes with Vent Tiles

function input(loadout: string[], opponentIds: string[] = []): LoadoutDraftInput {
  return { loadout, opponentIds, limits: TOWERS[1].limits, implementedIds: implemented, opponentName: 'Toby' };
}

describe('loadout draft', () => {
  it('locks every curse in and lets curses add to the budget', () => {
    const inp = input([MONUMENT, BLESS_YOU]);
    expect(lockedPicks(inp.loadout)).toEqual([BLESS_YOU]);
    expect(loadoutPointsLeft([BLESS_YOU], inp.limits)).toBe(9);
    const opts = loadoutOptions([BLESS_YOU], inp);
    expect(opts.find(o => o.id === BLESS_YOU)).toMatchObject({ locked: true, blocker: null });
    expect(validateLoadoutPicks([MONUMENT], inp)).toContain(`Missing curse ${BLESS_YOU}.`);
    expect(validateLoadoutPicks([BLESS_YOU, MONUMENT], inp)).toEqual([]);
  });

  it('only offers cards from the loadout', () => {
    expect(loadoutBlocker(CRAB, [], input([MONUMENT]))).toBe('Not in your loadout.');
  });

  it('caps Tower 1 at 3 cards and 8 points; curses use no card slot', () => {
    const inp = input([MONUMENT, VENT, SWIPE, CRAB, BLESS_YOU]);
    expect(loadoutBlocker(CRAB, [BLESS_YOU, MONUMENT, VENT, SWIPE], inp)).toBe('You can bring 3 cards.');
    expect(loadoutBlocker(CRAB, [BLESS_YOU, MONUMENT, VENT], inp)).toBeNull();
    const rich = input([LAVA, CRAB, MODIFIER_IDS.didIDoThat]);
    expect(loadoutBlocker(MODIFIER_IDS.didIDoThat, [LAVA, CRAB], rich)).toBe('Over budget: 2 pts left.');
  });

  it('caps each category at 2', () => {
    const inp = input([SWIPE, BREAD, MODIFIER_IDS.didIDoThat]);
    expect(loadoutBlocker(MODIFIER_IDS.didIDoThat, [SWIPE, BREAD], inp)).toBe('You already bring 2 from this category.');
  });

  it('greys out a shared card the opponent already has', () => {
    expect(loadoutBlocker(LAVA, [], input([LAVA], [LAVA]))).toBe('Already in play.');
  });

  it('greys out a card that clashes with the opponent\'s cards', () => {
    expect(loadoutBlocker(VENT, [], input([VENT], [PORTALS]))).toMatch(/Shares squares with/);
  });

  it('rejects picks over a cap', () => {
    const inp = input([MONUMENT, VENT, SWIPE, CRAB]);
    expect(validateLoadoutPicks([MONUMENT, VENT, SWIPE, CRAB], inp).length).toBeGreaterThan(0);
    expect(validateLoadoutPicks([MONUMENT, VENT, SWIPE], inp)).toEqual([]);
  });
});
