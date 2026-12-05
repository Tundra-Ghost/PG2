import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MatchTopBar from './MatchTopBar';

describe('Match top bar', () => {
  it('has the wooden Back plank and gear, with names that include the words on them', () => {
    const html = renderToStaticMarkup(createElement(MatchTopBar, { onBack: () => {} }));
    expect(html).toContain('park-plank park-back');
    expect(html).toMatch(/aria-label="Back to the menu"/);
    expect(html).toMatch(/aria-label="Settings"/);
    expect(html).toContain('Pigeon Chess');
  });

  it('puts the room badge between the two planks', () => {
    const html = renderToStaticMarkup(createElement(MatchTopBar, { onBack: () => {}, backLabel: 'Leave the match for the menu' }, createElement('span', null, 'Online · ROOM')));
    expect(html.indexOf('Online · ROOM')).toBeGreaterThan(html.indexOf('park-back'));
    expect(html.indexOf('Online · ROOM')).toBeLessThan(html.indexOf('aria-label="Settings"'));
    expect(html).toContain('Leave the match for the menu');
  });
});
