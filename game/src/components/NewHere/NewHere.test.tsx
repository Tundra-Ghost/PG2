import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { UnlockNotice } from '../../unlocks';
import NewHere from './NewHere';

const notice = (name: string): UnlockNotice => ({ key: `style:${name}`, kind: 'style', label: 'New Style', name, place: 'scrapbook' });
const text = (html: string) => html.replace(/<[^>]+>/g, '');

describe('New line', () => {
  it('ends the names with a full stop before a note, so they read as two sentences', () => {
    const html = renderToStaticMarkup(createElement(NewHere, { notices: [notice('YEET')], note: 'Styles and Quirks live on Card Mastery.' }));
    expect(text(html)).toBe('New: YEET. Styles and Quirks live on Card Mastery.');
  });

  it('adds no second stop after a name that ends a sentence', () => {
    const html = renderToStaticMarkup(createElement(NewHere, { notices: [notice('MINE!')], note: 'Styles and Quirks live on Card Mastery.' }));
    expect(text(html)).toBe('New: MINE! Styles and Quirks live on Card Mastery.');
  });

  it('lists names with no full stop when there is no note', () => {
    const html = renderToStaticMarkup(createElement(NewHere, { notices: [notice('Folio'), notice('Basil')] }));
    expect(text(html)).toBe('New: Folio, Basil');
  });

  it('shows nothing with no notices', () => {
    expect(renderToStaticMarkup(createElement(NewHere, { notices: [], note: 'x' }))).toBe('');
  });
});
