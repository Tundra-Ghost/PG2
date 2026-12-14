import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_ITEM_IDS, emptyProgression } from '../../gameCoreLite';
import Scrapbook from './Scrapbook';
import { SCRAPBOOK_PAGES, pageItems } from './scrapbookView';

const noop = () => {};
const owned = Object.fromEntries(DEFAULT_ITEM_IDS.map(id => [id, '']));
const render = (page: number, onSkins?: () => void) =>
  renderToStaticMarkup(createElement(Scrapbook, { save: emptyProgression(), owned, signedIn: false, onChange: noop, onBack: noop, onSkins, page }));
const at = (id: string) => SCRAPBOOK_PAGES.findIndex(p => p.id === id);

describe('Scrapbook log', () => {
  it('opens on the page it is given, with its count and a progress bar', () => {
    const html = render(at('boards'));
    expect(html).toContain('id="scrapbook-page-title" class=');
    expect(html).toMatch(/>Boards<\/h2>/);
    expect(html).toMatch(/Page 2 of 12 · \d+ of \d+ found/);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('Next page: Move effects');
  });

  it('shows locked items with a hint, and no equipment controls', () => {
    const html = render(at('pieces'), noop);
    expect(html).toContain('How to get it: Clear Tower 1 in Story.');
    expect(html).not.toContain('<select');
    expect(html).not.toContain('Use whole set');
  });

  it('offers Use in Skins only for found looks, and only with a Skins page', () => {
    expect(render(at('pieces'), noop)).toContain('aria-label="Use in Skins: Engraved"');
    expect(render(at('pieces'))).not.toContain('Use in Skins');
    expect(render(at('titles'), noop)).not.toContain('Use in Skins');
  });

  it('gives only a found mythic its shimmer layer', () => {
    const page = SCRAPBOOK_PAGES[at('mythics')];
    const [found, locked] = pageItems(page, {}).map(v => v.item.id);
    expect(locked).toBeDefined();
    const html = renderToStaticMarkup(
      createElement(Scrapbook, { save: emptyProgression(), owned: { ...owned, [found]: '' }, signedIn: false, onChange: noop, onBack: noop, page: at('mythics') }),
    );
    expect(html.match(/mythicShine/g)).toHaveLength(1);
    expect(render(at('mythics'))).not.toMatch(/mythicShine/);
  });

  it('has no Next page button on the last page', () => {
    const html = render(SCRAPBOOK_PAGES.length - 1);
    expect(html).toMatch(/>Card Mastery<\/h2>/);
    expect(html).not.toContain('Next page:');
  });
});
