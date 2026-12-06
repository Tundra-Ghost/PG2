import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { startReplayState, type StoryLine } from '@pigeon-chess/game-core';
import GameStatus from './GameStatus';

const finished = () => ({ ...startReplayState('closing-card', 3, [], []), status: 'checkmate' as const, turn: 'white' as const });
const render = (closing: StoryLine[]) =>
  renderToStaticMarkup(createElement(GameStatus, { state: finished(), onNewGame: () => {}, closing, sides: { you: 'white' } }));

describe('Story closing lines on the result card', () => {
  it('shows the first line in a bubble with its speaker, and how many are left', () => {
    const html = render([
      { id: 'a', speaker: 'Pim', text: "We'll think about it." },
      { id: 'b', speaker: 'Priya', text: 'Together.' },
    ]);
    expect(html).toContain('data-closing');
    expect(html).toContain('Pim');
    expect(html).toContain('“We&#x27;ll think about it.”');
    expect(html).toContain('Next › 1 of 2');
    expect(html).toContain('aria-disabled="false"');
    expect(html).not.toContain('Together.');
  });

  it('a single line is not tappable, and a stage direction is not quoted', () => {
    const html = render([{ id: 'a', speaker: 'Pigeon', text: '(a small, respectful nod)' }]);
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain('Next ›');
    expect(html).toContain('(a small, respectful nod)');
    expect(html).not.toContain('“(a small');
  });

  it('shows nothing without lines', () => {
    expect(render([])).not.toContain('data-closing');
  });
});
