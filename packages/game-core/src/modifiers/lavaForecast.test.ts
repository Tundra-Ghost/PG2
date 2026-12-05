import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import { MODIFIER_IDS } from './ids';
import { getForecast } from './definitions/crystal-ball';

describe('Crystal Ball and The Floor Is Lava', () => {
  it('the lava moving is an event, and Crystal Ball marks where it lands', () => {
    let state = chessEngine.getInitialState();
    state = chessEngine.beginTurn(chessEngine.activateDraftModifiers(state, [
      { id: MODIFIER_IDS.floorIsLava, sourceColor: null },
      { id: MODIFIER_IDS.crystalBall, sourceColor: 'white' },
    ]));
    const forecast = getForecast(state, 'white');
    const lava = [...forecast.entries()].filter(([, mark]) => mark.title === 'The Floor Is Lava' || mark.title === 'Lava');
    expect(lava.length).toBeGreaterThan(0);
    // Played for real, the lava does move with an event on those squares.
    const moves: Array<[string, string]> = [['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1']];
    for (const [from, to] of moves) state = chessEngine.applyMove(state, { from: from as never, to: to as never, playerColor: state.turn });
    const event = state.eventHistory.find(e => e.modifierId === MODIFIER_IDS.floorIsLava && /lava moves/.test(e.message));
    expect(event?.squares?.length).toBeGreaterThan(0);
  });
});
