import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { emptyProgression } from '../../gameCoreLite';
import SkinsScreen from './SkinsScreen';
import SkinsPanel from '../Settings/SkinsPanel';

const noop = () => {};

describe('Skins page', () => {
  const html = renderToStaticMarkup(
    createElement(SkinsScreen, { save: emptyProgression(), owned: { 'pieces:classic': '', 'pieces:tournament': '' }, session: 'signedOut', onChange: noop, onBack: noop, onScrapbook: noop }),
  );

  it('has whole sets, a picker per piece, the looks and the pigeon', () => {
    expect(html).toContain('Use whole set');
    for (const type of ['King', 'Queen', 'Rooks', 'Bishops', 'Knights', 'Pawns']) expect(html).toContain(`${type}: piece set`);
    expect(html).toContain('id="skins-board"');
    expect(html).toContain('id="avatar-title"');
    expect(html).toContain('See everything you have found in the Scrapbook');
  });

  it('leaves the whole-set radio list to Settings, and uses no native select', () => {
    expect(html).not.toContain('id="skins-pieces"');
    expect(html).not.toContain('<select');
  });

  it('Settings keeps the piece set list and links to the Skins page', () => {
    const settings = renderToStaticMarkup(createElement(SkinsPanel, { onOpenSkins: noop }));
    expect(settings).toContain('id="skins-pieces"');
    expect(settings).toContain('Open the Skins page');
    expect(renderToStaticMarkup(createElement(SkinsPanel, {}))).not.toContain('Open the Skins page');
  });
});

describe('Skins saved line', () => {
  const lede = (session: 'signedOut' | 'checking') =>
    renderToStaticMarkup(createElement(SkinsScreen, { save: emptyProgression(), owned: { 'pieces:classic': '' }, session, onChange: noop, onBack: noop }));

  it('asks to sign in only when signed out, never while the session is checked', () => {
    expect(lede('signedOut')).toContain('Sign in to keep it on every device.');
    expect(lede('checking')).not.toContain('Sign in');
  });
});
