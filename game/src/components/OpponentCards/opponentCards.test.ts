import { describe, expect, it } from 'vitest';
import { MODIFIER_IDS, startReplayState, type ModifierInstance } from '@pigeon-chess/game-core';
import { opponentCardRows } from './opponentCards';

const withMods = (mods: ModifierInstance[]) => ({ ...startReplayState('opp-cards', 1, [], []), activeModifiers: mods });

describe('Opponent cards chip', () => {
  it('lists only the cards the opponent owns, with a one-line summary', () => {
    const state = withMods([
      { id: MODIFIER_IDS.ventTiles, name: 'Vent Tiles', activeFor: 'both', sourceColor: null },
      { id: MODIFIER_IDS.holdMyBread, name: 'Wonderbread', activeFor: 'black', sourceColor: 'black' },
      { id: MODIFIER_IDS.crabRave, name: 'Crab Rave', activeFor: 'white', sourceColor: 'white' },
    ]);
    const rows = opponentCardRows(state, 'black');
    expect(rows.map(r => r.id)).toEqual([MODIFIER_IDS.holdMyBread]);
    expect(rows[0].line.length).toBeGreaterThan(0);
    expect(rows[0].rules.length).toBeGreaterThan(0);
    expect(opponentCardRows(state, 'white').map(r => r.id)).toEqual([MODIFIER_IDS.crabRave]);
  });

  it('keeps a shared card in the drawer even when someone drafted it, and lists House Rules', () => {
    const state = withMods([
      { id: MODIFIER_IDS.ventTiles, name: 'Vent Tiles', activeFor: 'both', sourceColor: 'black' },
      { id: 'house:blanket-fort', name: 'Blanket Fort', activeFor: 'black', sourceColor: 'black' },
    ]);
    const rows = opponentCardRows(state, 'black');
    expect(rows.map(r => r.id)).toEqual(['house:blanket-fort']);
    expect(rows[0]).toMatchObject({ house: true, name: 'Blanket Fort' });
  });

  it('2v1: the bot plays Black, so its cards are listed for Black', () => {
    const state = withMods([{ id: MODIFIER_IDS.crabRave, name: 'Crab Rave', activeFor: 'black', sourceColor: 'black' }]);
    expect(opponentCardRows(state, 'black').map(r => r.id)).toEqual([MODIFIER_IDS.crabRave]);
  });

  it('has no rows when the opponent brought nothing', () => {
    expect(opponentCardRows(withMods([]), 'black')).toEqual([]);
  });
});
