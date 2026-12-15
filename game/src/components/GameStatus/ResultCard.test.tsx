import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ResultCard from './ResultCard';

const noop = () => {};

describe('ResultCard', () => {
  const html = renderToStaticMarkup(createElement(ResultCard, { emoji: '🏆', headline: 'You win', sub: 'by checkmate', actionLabel: 'New game', onAction: noop, onSeeBoard: noop }));

  it('is a dialog named by its headline and described by its subtitle', () => {
    expect(html).toContain('role="dialog"');
    // Not modal: the phone drawer opens above it.
    expect(html).not.toContain('aria-modal');
    expect(html).toContain('aria-labelledby="game-result"');
    expect(html).toContain('aria-describedby="game-result-sub"');
    expect(html).toMatch(/id="game-result-sub"[^>]*>by checkmate</);
  });

  it('lets the headline take focus when the card opens', () => {
    expect(html).toMatch(/id="game-result" tabindex="-1"[^>]*>You win</);
  });
});
