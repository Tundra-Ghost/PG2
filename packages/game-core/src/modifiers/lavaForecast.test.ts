import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import { MODIFIER_IDS } from './ids';
import { getForecast } from './definitions/crystal-ball';
import { getLavaPreview } from './definitions/floor-is-lava';

describe('Crystal Ball and The Floor Is Lava', () => {
  it('Crystal Ball marks where the lava lands next, though the lava moves without an event', () => {
    let state = chessEngine.getInitialState();
    // A seed where no look-ahead move steps on lava: a burn is forecast too, by its own event.
    state = { ...state, prngSeed: 2, prngState: 2 };
    state = chessEngine.beginTurn(chessEngine.activateDraftModifiers(state, [
      { id: MODIFIER_IDS.floorIsLava, sourceColor: null },
      { id: MODIFIER_IDS.crystalBall, sourceColor: 'white' },
    ]));
    const forecast = getForecast(state, 'white');
    const lava = [...forecast.entries()].filter(([, mark]) => mark.title === 'Lava');
    // Exactly the squares the lava moves to next, never the ones it is leaving.
    const now = [...state.tiles.entries()].filter(([, tile]) => tile.effects.some(e => e.type === 'lava')).map(([sq]) => sq);
    expect(lava).toHaveLength(getLavaPreview(state).length);
    for (const sq of now) expect(forecast.has(sq), sq).toBe(false);
    expect(lava.map(([sq]) => sq).sort()).toEqual([...getLavaPreview(state)].sort());
    // No new feed event: a lava move still looks and sounds different from a burn.
    expect(state.eventHistory.some(e => e.modifierId === MODIFIER_IDS.floorIsLava)).toBe(false);
  });
});
