import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import GameStatus from './GameStatus';
import { startMatchState } from '../../savedBotReplay';

const state = startMatchState('ticker-test', 1, [], [], [], 'white');
const render = (infoMessage: string, infoInTicker?: boolean) =>
  renderToStaticMarkup(createElement(GameStatus, { state, onNewGame: () => {}, infoMessage, infoInTicker }));

describe('status message already on the ticker (#1234)', () => {
  it('marks a declined draw so phones add no row for it, and still reads it out', () => {
    const html = render('Rook declined the draw.', true);
    expect(html).toMatch(/class="[^"]*centerStatus[^"]*inTicker/);
    // The status span is marked too: phones hide it, so only the ticker reads the decline out.
    expect(html).toMatch(/class="[^"]*srOnly[^"]*inTicker[^"]*" role="status">Rook declined the draw\./);
  });

  it('leaves other messages, like a disconnect, as their own row', () => {
    expect(render('Opponent disconnected.')).not.toContain('inTicker');
  });
});
