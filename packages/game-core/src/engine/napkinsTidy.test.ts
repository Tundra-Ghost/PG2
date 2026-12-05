import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { applyReplayAction } from '../replay/replay';
import { MATCH_NAPKINS as N, withNapkins } from './napkins';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { MODIFIER_IDS } from '../modifiers/ids';
import type { GameState, Square } from './types';

const nap = (state: GameState, id: string, targets: string[] = []) => applyReplayAction(state, { t: 'napkin', id, targets: targets as Square[] });
const kings = () => [makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8')];

describe('N12 Tidy Up', () => {
  it('removes a Lava square; never a boss\'s Lava; does not use the move', () => {
    const lava = withNapkins(makeEmptyState(kings()), 'white');
    lava.tiles.set('d4', { square: 'd4', effects: [{ type: 'lava', turnsRemaining: -1 }] });
    const tidy = nap(lava, N.tidyUp, ['d4'])!;
    expect(tidy.tiles.get('d4')?.effects.some(e => e.type === 'lava') ?? false).toBe(false);
    expect(tidy.turn).toBe('white');
    expect(nap(lava, N.tidyUp, ['e4'])).toBeNull();
    expect(nap(withNapkins({ ...lava, napkins: undefined }, 'white', { boss: true }), N.tidyUp, ['d4'])).toBeNull();
  });

  it('removes a card wall, never one with no owner, never to give check', () => {
    const walled = withNapkins(makeEmptyState([...kings(), makePiece('rook', 'white', 'h1')]), 'white');
    walled.tiles.set('h4', { square: 'h4', effects: [], isVoid: true, barrier: { kind: 'wall', owner: 'black', until: 99 } });
    walled.tiles.set('c4', { square: 'c4', effects: [], isVoid: true, barrier: { kind: 'wall', owner: 'black', until: 99 } });
    walled.tiles.set('e4', { square: 'e4', effects: [], isVoid: true, barrier: { kind: 'wall', until: 99 } });
    expect(nap(walled, N.tidyUp, ['h4'])).toBeNull();
    expect(nap(walled, N.tidyUp, ['e4'])).toBeNull();
    const cleared = nap(walled, N.tidyUp, ['c4'])!;
    expect(cleared.tiles.get('c4')?.barrier).toBeUndefined();
    expect(cleared.tiles.get('c4')?.isVoid ?? false).toBe(false);
  });

  it('waits while something is hidden', () => {
    const fog = withNapkins(makeEmptyState(kings()), 'white');
    fog.activeModifiers = [{ id: MODIFIER_IDS.darkAndScared, name: "It's Dark And I'm Scared", activeFor: 'both', sourceColor: null }];
    fog.tiles.set('b2', { square: 'b2', effects: [{ type: 'lava', turnsRemaining: -1 }] });
    expect(nap(fog, N.tidyUp, ['b2'])).toBeNull();
  });
});
