import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, MODIFIER_IDS } from '@pigeon-chess/game-core';
import DraftScreen from './DraftScreen';

const noop = () => {};

function render(turn: 'player' | 'opponent') {
  return renderToStaticMarkup(
    createElement(DraftScreen, {
      opponentName: 'Pal',
      onBack: noop,
      online: {
        myPicks: [],
        theirPicks: [MODIFIER_IDS.gerald],
        turn,
        iAmDone: false,
        theyAreDone: false,
        iAmRandom: false,
        theyAreRandom: false,
        onPick: noop,
        onFinish: noop,
        onRandom: noop,
        opponent: { avatar: null, rating: null, away: false },
      },
    }),
  );
}

describe('online draft while the opponent picks (#367)', () => {
  it('lists every modifier on offer as a card you can open', () => {
    const html = render('opponent');
    const grid = html.slice(html.indexOf('aria-label="Modifiers"'), html.indexOf('<aside'));
    const shown = ALL_MODIFIERS.filter(card => grid.includes(`>${card.name.replace(/&/g, '&amp;').replace(/'/g, '&#x27;')}<`));
    expect(shown.length).toBeGreaterThan(10);
    // Nothing in the grid is disabled while waiting: every button stays focusable.
    expect(grid).toContain('<button');
    expect(grid).not.toMatch(/<button[^>]*\sdisabled=""/);
    // The one-tap Draft buttons are aria-disabled and say why.
    expect(grid).toMatch(/<button[^>]*aria-disabled="true"/);
    expect(grid).toContain('Wait for');
  });

  it("makes the opponent's picks readable on both turns", () => {
    const name = ALL_MODIFIERS.find(card => card.id === MODIFIER_IDS.gerald)!.name.replace(/'/g, '&#x27;');
    for (const turn of ['player', 'opponent'] as const) {
      expect(render(turn)).toContain(`aria-label="Read ${name}"`);
    }
  });
});
