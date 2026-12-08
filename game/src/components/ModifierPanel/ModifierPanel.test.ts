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

describe('drawer category colours', () => {
  const lum = (h: string) => {
    const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x! + 0.05) / (y! + 0.05);
  };

  it('keeps every icon at 3:1 or more on the drawer, top and bottom', async () => {
    const { DRAWER_COLORS } = await import('./ModifierPanel');
    for (const color of Object.values(DRAWER_COLORS)) {
      // The panel runs from rgb(12, 32, 55) at the top to rgb(31, 77, 135) at the bottom.
      expect(ratio(color, '#0c2037')).toBeGreaterThanOrEqual(3);
      expect(ratio(color, '#1f4d87')).toBeGreaterThanOrEqual(3);
    }
  });
});
