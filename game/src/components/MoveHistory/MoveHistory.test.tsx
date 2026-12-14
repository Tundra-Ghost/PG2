import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { chessEngine } from '@pigeon-chess/game-core';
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
