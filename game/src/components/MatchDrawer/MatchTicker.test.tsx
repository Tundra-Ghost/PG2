import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MatchTicker } from './MatchDrawer';

describe('Moves and chat ticker read-out', () => {
  it('reads the line from one live region beside the button, not inside it', () => {
    const html = renderToStaticMarkup(createElement(MatchTicker, { line: 'Rook declined the draw.', onOpen: () => {} }));
    const button = html.slice(0, html.indexOf('</button>'));
    expect(button).not.toMatch(/aria-live|role="status"/);
    expect(html.slice(html.indexOf('</button>'))).toMatch(/role="status">Rook declined the draw\.</);
  });
});
