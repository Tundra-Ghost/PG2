import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MODIFIER_IDS, startTwoVsOneGame, type GameState } from '@pigeon-chess/game-core';
import { SkyChips } from './SkyChips';

const render = (state: GameState) => renderToStaticMarkup(createElement(SkyChips, { state }));

describe('SkyChips (2v1 screen)', () => {
  it('shows nothing without Night Shift or Masquerade', () => {
    expect(render(startTwoVsOneGame({ picks: { A: [], B: [], bot: [] } }, 7))).toBe('');
  });

  it('shows the Night Shift sky, counted in cycles', () => {
    const state = startTwoVsOneGame({ picks: { A: [MODIFIER_IDS.nightShift], B: [], bot: [] } }, 7);
    expect(render(state)).toContain('Day: night in 8 rounds');
    expect(render({ ...state, seats: { ...state.seats!, cycle: 9 } })).toContain('Night: 4 rounds left');
  });

  it('shows the Masquerade mask counter', () => {
    const state = startTwoVsOneGame({ picks: { A: [MODIFIER_IDS.masquerade], B: [], bot: [] } }, 7);
    expect(render(state)).toContain('Masquerade: masks off in 6 rounds');
  });
});
