import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MODIFIER_IDS, chessEngine } from '@pigeon-chess/game-core';
import MoveHistory from './MoveHistory';

describe('Moves and chat: a declined draw offer (#1206)', () => {
  it('shows the line after the move it came on', () => {
    const start = chessEngine.getInitialState();
    const state = chessEngine.applyMove(start, { from: 'e2', to: 'e4', playerColor: 'white' });
    const html = renderToStaticMarkup(createElement(MoveHistory, {
      state,
      whiteLabel: 'You',
      blackLabel: 'ptr21b',
      viewerColor: 'white',
      notes: [{ id: 'decline-1', ply: 1, order: 159.5, actor: 'Draw offer', text: 'ptr21b declined the draw.', mine: false }],
    }));
    expect(html).toContain('ptr21b declined the draw.');
    expect(html.indexOf('e4')).toBeLessThan(html.indexOf('declined the draw'));
  });
});

describe('Moves and chat: an event before the first move (#1217)', () => {
  /** A game where White's Spoiler fires at the start of move 1. */
  function firedAtStart() {
    const start = chessEngine.getInitialState();
    start.rules = { [MODIFIER_IDS.spoilerAlert]: 2 };
    start.activeModifiers = [{ id: MODIFIER_IDS.spoilerAlert, name: 'Spoiler Alert', activeFor: 'both', sourceColor: null }];
    start.modifierState[MODIFIER_IDS.spoilerAlert] = { roll: { chance: { white: 100, black: 0 } } };
    return chessEngine.beginTurn(start);
  }
  const render = (state: ReturnType<typeof firedAtStart>) =>
    renderToStaticMarkup(createElement(MoveHistory, { state, whiteLabel: 'You', blackLabel: 'Chick', viewerColor: 'white' }));

  it('shows a Spoiler that fires on move 1 at once, not "No moves yet"', () => {
    const html = render(firedAtStart());
    expect(html).toContain('You marks a piece.');
    expect(html).not.toContain('No moves yet');
  });

  it('keeps the line once after the move is played, grouped with move 1', () => {
    const state = chessEngine.applyMove(firedAtStart(), { from: 'e2', to: 'e4', playerColor: 'white', spoiler: 'g1' });
    const html = render(state);
    expect(html.split('You marks a piece.')).toHaveLength(2);
    expect(html.indexOf('e4')).toBeLessThan(html.indexOf('You marks a piece.'));
  });
});
