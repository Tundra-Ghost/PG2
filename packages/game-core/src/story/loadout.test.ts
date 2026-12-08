import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { ALL_MODIFIERS } from '../modifiers/data';
import { isSharedDraftModifier } from '../modifiers/scope';
import { isCurse } from './run';
import { modifierRegistry } from '../modifiers/registry';
import { lockedPicks, loadoutBlocker, loadoutOptions, loadoutPointsLeft, validateLoadoutPicks, type LoadoutDraftInput } from './loadout';
import { TOWERS } from './towers';

const implemented = new Set(modifierRegistry.getAll().map(def => def.id));
const BLESS_YOU = MODIFIER_IDS.blessYou;
const LAVA = MODIFIER_IDS.floorIsLava; // shared, 3 pts
const VENT = MODIFIER_IDS.ventTiles; // A, 2 pts
const MONUMENT = MODIFIER_IDS.monumentToGerald; // A, 1 pt
const SWIPE = MODIFIER_IDS.retaliatorySwipe; // C, 3 pts
const BREAD = MODIFIER_IDS.holdMyBread; // C, 3 pts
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
    expect(validateLoadoutPicks([MONUMENT], inp)).toContain('Missing curse Bless You.');
    expect(validateLoadoutPicks([BLESS_YOU, MONUMENT], inp)).toEqual([]);
  });

  it('only offers cards from the loadout', () => {
    expect(loadoutBlocker(CRAB, [], input([MONUMENT]))).toBe('Not in your loadout.');
  });

  it('caps Tower 1 at 3 cards and 8 points; curses use no card slot', () => {
    const inp = input([MONUMENT, VENT, SWIPE, CRAB, BLESS_YOU]);
    expect(loadoutBlocker(CRAB, [BLESS_YOU, MONUMENT, VENT, SWIPE], inp)).toBe('You can bring 3 cards.');
    expect(loadoutBlocker(CRAB, [BLESS_YOU, MONUMENT, VENT], inp)).toBeNull();
    const rich = input([LAVA, CRAB, MODIFIER_IDS.yeet]);
    expect(loadoutBlocker(MODIFIER_IDS.yeet, [LAVA, CRAB], rich)).toBe('Over budget: 2 pts left.');
  });

  it('caps each category at 2', () => {
    // A third ability that fits the budget (3 + 3 + 2 = 8), so the category cap is what blocks it.
    const inp = input([SWIPE, BREAD, MODIFIER_IDS.bankedEnPassant]);
    expect(loadoutBlocker(MODIFIER_IDS.bankedEnPassant, [SWIPE, BREAD], inp)).toBe('You already bring 2 from this category.');
  });

  it('greys out a shared card the opponent already has', () => {
    expect(loadoutBlocker(LAVA, [], input([LAVA], [LAVA]))).toBe('Already in play.');
  });

  it('greys out a card that clashes with the opponent\'s cards', () => {
    expect(loadoutBlocker(VENT, [], input([VENT], [PORTALS]))).toMatch(/Shares squares with/);
  });

  it('rejects picks over a cap', () => {
    const inp = input([MONUMENT, VENT, SWIPE, CRAB]);
    expect(validateLoadoutPicks([MONUMENT, VENT, SWIPE, CRAB], inp)).toEqual(['Crab Rave: You can bring 3 cards.']);
    expect(validateLoadoutPicks([MONUMENT, VENT, SWIPE], inp)).toEqual([]);
  });

  it('rejects a curse Viktor does not own (no free budget)', () => {
    const inp = input([MONUMENT, VENT]);
    expect(validateLoadoutPicks([BLESS_YOU, MONUMENT, VENT], inp)).toContain('Bless You: Not in your loadout.');
  });

  it('rejects a duplicate pick and an unbuilt card', () => {
    const inp = input([MONUMENT, VENT]);
    expect(validateLoadoutPicks([MONUMENT, MONUMENT], inp)).toContain('A card is picked twice.');
    const unbuilt = { ...inp, implementedIds: new Set([...implemented].filter(id => id !== VENT)) };
    expect(validateLoadoutPicks([VENT], unbuilt)).toEqual(['Vent Tiles: Not in this build yet.']);
  });

  it('checks a card against a locked curse it conflicts with', () => {
    const inp = input([MODIFIER_IDS.smallCouncil, MODIFIER_IDS.mine]);
    expect(loadoutBlocker(MODIFIER_IDS.smallCouncil, [MODIFIER_IDS.mine], inp)).toMatch(/Does not work with/);
    expect(validateLoadoutPicks([MODIFIER_IDS.mine, MODIFIER_IDS.smallCouncil], inp).length).toBeGreaterThan(0);
  });

  it('does not depend on pick order for partner cards', () => {
    const inp = input([MODIFIER_IDS.footprints, MODIFIER_IDS.darkAndScared]);
    expect(validateLoadoutPicks([MODIFIER_IDS.footprints, MODIFIER_IDS.darkAndScared], inp)).toEqual([]);
    expect(validateLoadoutPicks([MODIFIER_IDS.darkAndScared, MODIFIER_IDS.footprints], inp)).toEqual([]);
  });

  it('marks a picked card whose partner was removed', () => {
    const inp = input([MODIFIER_IDS.footprints, MODIFIER_IDS.darkAndScared]);
    const opts = loadoutOptions([MODIFIER_IDS.footprints], inp);
    expect(opts.find(o => o.id === MODIFIER_IDS.footprints)!.blocker).toMatch(/fog card/);
  });

  it('no curse is a shared card, so a locked curse is never "already in play"', () => {
    for (const card of ALL_MODIFIERS.filter(c => isCurse(c.id))) expect(isSharedDraftModifier(card.id)).toBe(false);
  });
});
