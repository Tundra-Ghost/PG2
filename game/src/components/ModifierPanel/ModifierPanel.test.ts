import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { chessEngine, quirkReady, quirksFor, type GameState } from '@pigeon-chess/game-core';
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

describe('ModifierPanel sides follow the player colour (#858)', () => {
  const HATOFUL = 'MOD-E001';
  const quirk = quirksFor(HATOFUL).find(q => quirkReady(q.id))!;
  const panel = (player: 'white' | 'black') => {
    const base = chessEngine.getInitialState();
    const state: GameState = {
      ...base,
      activeModifiers: [{ id: HATOFUL, name: 'Hatoful Gambit', activeFor: player, sourceColor: player }],
      relics: { white: [], black: [], [player]: [quirk.id] },
    };
    return renderToStaticMarkup(createElement(ModifierPanel, { state, playerColor: player, playerLabel: 'Your Draft', opponentLabel: 'Brother Pip Draft' }));
  };

  for (const player of ['white', 'black'] as const) {
    it(`lists your own card and Quirk as yours when you play ${player}`, () => {
      const html = panel(player);
      expect(html).toContain('1 yours');
      expect(html).toContain('0 theirs');
      expect(html).toContain(`Your Quirk: ${quirk.name}`);
      expect(html).not.toContain('Their Quirk');
      expect(html.indexOf('Your Draft')).toBeLessThan(html.indexOf('Hatoful Gambit'));
      expect(html.indexOf('Hatoful Gambit')).toBeLessThan(html.indexOf('Brother Pip Draft'));
    });
  }
});
