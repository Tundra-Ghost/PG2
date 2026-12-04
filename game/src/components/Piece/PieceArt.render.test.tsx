import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PieceArt from './PieceArt';

describe('piece art for screen readers', () => {
  it('keeps the ASCII and Phosphor glyphs out of the page text, hidden from assistive tech', () => {
    for (const set of ['ascii', 'phosphor']) {
      const html = renderToStaticMarkup(createElement(PieceArt, { type: 'king', color: 'white', set }));
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain('data-glyph-art');
      // The glyphs go into a shadow root after mount, never into the page's own markup.
      expect(html).not.toContain('<text');
    }
  });

  it('draws other sets inline, still hidden', () => {
    const html = renderToStaticMarkup(createElement(PieceArt, { type: 'king', color: 'white', set: 'classic' }));
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('<svg');
  });
});
