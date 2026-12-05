import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import { MODIFIER_IDS } from './ids';
import { getForecast } from './definitions/crystal-ball';

describe('Crystal Ball and The Floor Is Lava', () => {
  it('Crystal Ball marks where the lava lands next, though the lava moves without an event', () => {
    let state = chessEngine.getInitialState();
    state = chessEngine.beginTurn(chessEngine.activateDraftModifiers(state, [
      { id: MODIFIER_IDS.floorIsLava, sourceColor: null },
      { id: MODIFIER_IDS.crystalBall, sourceColor: 'white' },
    ]));
    const forecast = getForecast(state, 'white');
    const lava = [...forecast.entries()].filter(([, mark]) => mark.title === 'Lava');
    expect(lava.length).toBeGreaterThan(0);
    // No new feed event: a lava move still looks and sounds different from a burn.
    expect(state.eventHistory.some(e => e.modifierId === MODIFIER_IDS.floorIsLava)).toBe(false);
  });
});
