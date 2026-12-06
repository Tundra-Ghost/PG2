import { describe, expect, it } from 'vitest';
import { MODIFIER_IDS, startReplayState, type ModifierInstance } from '@pigeon-chess/game-core';
import { opponentCardRows } from './opponentCards';

const withMods = (mods: ModifierInstance[]) => ({ ...startReplayState('opp-cards', 1, [], []), activeModifiers: mods });

describe('Opponent cards chip', () => {
  it('lists only the cards the opponent owns, with a one-line summary', () => {
    const state = withMods([
      { id: MODIFIER_IDS.ventTiles, name: 'Vent Tiles', activeFor: 'both', sourceColor: null },
      { id: MODIFIER_IDS.holdMyBread, name: 'Hold My Bread', activeFor: 'black', sourceColor: 'black' },
      { id: MODIFIER_IDS.crabRave, name: 'Crab Rave', activeFor: 'white', sourceColor: 'white' },
    ]);
    const rows = opponentCardRows(state, 'black');
    expect(rows.map(r => r.id)).toEqual([MODIFIER_IDS.holdMyBread]);
    expect(rows[0].line.length).toBeGreaterThan(0);
    expect(rows[0].rules.length).toBeGreaterThan(0);
    expect(opponentCardRows(state, 'white').map(r => r.id)).toEqual([MODIFIER_IDS.crabRave]);
  });

  it('has no rows when the opponent brought nothing', () => {
    expect(opponentCardRows(withMods([]), 'black')).toEqual([]);
  });
});
