import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  chessEngine,
  LAVA_QUIRKS,
  MODIFIER_IDS,
  movesUntilLava,
  type Color,
  type GameState,
} from '@pigeon-chess/game-core';
import { ModifierHand } from './ModifierPanel';

const lava = MODIFIER_IDS.floorIsLava;

function hand(state: GameState, playerColor: Color) {
  return renderToStaticMarkup(createElement(ModifierHand, { state, playerColor, onInspect: () => {} }));
}

describe('Match hand', () => {
  it('uses the current turn and the drafter’s Slow Burn interval, even with Black playing', () => {
    const active = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: lava, sourceColor: 'black' },
    ]);
    expect(hand(active, 'white')).toContain('Inspect The Floor Is Lava, Shared, In 2 moves');
    const slow: GameState = { ...active, relics: { white: [], black: [LAVA_QUIRKS.slowBurn] } };
    expect(movesUntilLava(slow)).toBe(3);
    expect(hand({ ...slow, turnNumber: 3 }, 'black')).toContain('Moves next');
    expect(hand({ ...slow, turnNumber: 4 }, 'black')).toContain('In 4 moves');
  });

  it('lights only the copy that fired and suppresses the indicator during a history blackout', () => {
    const state = chessEngine.getInitialState();
    const id = 'MOD-C009';
    state.activeModifiers = [
      { id, name: 'YEET', sourceColor: 'white', activeFor: 'white' },
      { id, name: 'YEET', sourceColor: 'black', activeFor: 'black' },
      { id: MODIFIER_IDS.fiftyFirstMoves, name: '50 First Moves', sourceColor: 'white', activeFor: 'white' },
    ];
    state.eventHistory = [
      {
        id: 'test',
        modifierId: id,
        title: 'YEET',
        type: 'modifier',
        color: 'black',
        message: 'thrown',
        ply: 0,
      },
    ];
    expect(hand(state, 'black')).toContain('Yours, just activated');
    expect(hand(state, 'white')).toContain('Theirs, just activated');
    expect(hand(state, 'white')).not.toContain('Yours, just activated');
    state.flags.fullMoveNumber = 6;
    expect(hand(state, 'white')).not.toContain('just activated');
    expect(hand(state, 'black')).toContain('Yours, just activated');
  });
});
