import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { chessEngine, type GameState } from '@pigeon-chess/game-core';
import ModifierPanel from './ModifierPanel';

const YEET = 'MOD-C009';

describe('ModifierPanel for the Black player online', () => {
  it('lists Black\'s own picks under Your Draft, with flair, and counts the right way round', () => {
    const base = chessEngine.getInitialState();
    const state: GameState = {
      ...base,
      activeModifiers: [{ id: YEET, name: 'YEET', activeFor: 'black', sourceColor: 'black' }],
    };
    const html = renderToStaticMarkup(
      createElement(ModifierPanel, { state, playerColor: 'black', playerLabel: 'Your Draft', opponentLabel: 'Alice Draft', mastery: { black: { [YEET]: 5 } } }),
    );
    expect(html).toContain('1 yours');
    expect(html).toContain('0 theirs');
    expect(html.indexOf('Your Draft')).toBeLessThan(html.indexOf('YEET'));
    expect(html.indexOf('YEET')).toBeLessThan(html.indexOf('Alice Draft'));
  });
});
