import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { COLLECTION, DEFAULT_ITEM_IDS, emptyProgression } from '../../gameCoreLite';
import type { UnlockNotice } from '../../unlocks';
import Scrapbook from './Scrapbook';
import { SCRAPBOOK_PAGES, pageItems } from './scrapbookView';

const noop = () => {};
const owned = Object.fromEntries(DEFAULT_ITEM_IDS.map(id => [id, '']));
const render = (page: number, onSkins?: () => void) =>
  renderToStaticMarkup(createElement(Scrapbook, { save: emptyProgression(), owned, session: 'signedOut', onChange: noop, onBack: noop, onSkins, page }));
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
      createElement(Scrapbook, { save: emptyProgression(), owned: { ...owned, [found]: '' }, session: 'signedOut', onChange: noop, onBack: noop, page: at('mythics') }),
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

describe('Scrapbook with new finds (#1161)', () => {
  const trinket = COLLECTION.find(item => item.kind === 'trinket')!;
  const board = COLLECTION.find(item => item.kind === 'board' && !(item.id in owned))!;
  const notice = (key: string, kind: UnlockNotice['kind']): UnlockNotice =>
    ({ key, kind, label: 'New', name: key, place: 'scrapbook' }) as UnlockNotice;
  const open = (newHere: UnlockNotice[], page = 0) =>
    renderToStaticMarkup(
      createElement(Scrapbook, {
        save: emptyProgression(),
        owned: { ...owned, [trinket.id]: '2026-12-14', [board.id]: '2026-12-14' },
        session: 'signedOut', onChange: noop, onBack: noop, page, newHere,
      }),
    );

  it('opens on the page of a new find, not the page it was left on', () => {
    expect(open([notice(`item:${trinket.id}`, 'item')])).toMatch(/>Trinkets<\/h2>/);
  });

  it('picks the first page that has one', () => {
    expect(open([notice(`item:${trinket.id}`, 'item'), notice(`item:${board.id}`, 'item')], at('keepsakes'))).toMatch(/>Boards<\/h2>/);
  });

  it('opens on Card Mastery for a new Style', () => {
    expect(open([notice('style:MOD-A003', 'style')])).toMatch(/>Card Mastery<\/h2>/);
  });

  it('keeps the page it was given when nothing new is on a page', () => {
    expect(open([], at('boards'))).toMatch(/>Boards<\/h2>/);
    expect(open([notice('item:no-such-item', 'item')], at('boards'))).toMatch(/>Boards<\/h2>/);
  });
});

describe('Scrapbook saved line', () => {
  it('asks to sign in only when signed out, never while the session is checked', () => {
    expect(render(0)).toContain('Sign in to keep it on every device.');
    const checking = renderToStaticMarkup(createElement(Scrapbook, { save: emptyProgression(), owned, session: 'checking', onChange: noop, onBack: noop, page: 0 }));
    expect(checking).not.toContain('Sign in');
  });
});
