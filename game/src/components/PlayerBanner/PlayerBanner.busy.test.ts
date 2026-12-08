import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PlayerBanner from './PlayerBanner';

describe('player banner badge', () => {
  it('pulses only when told a long wait is going on', () => {
    const base = { role: 'Story', name: 'Wren', subtitle: 'Story', badge: 'Thinking hard…' };
    expect(renderToStaticMarkup(createElement(PlayerBanner, { ...base, badgeBusy: true }))).toMatch(/class="[^"]*badgeBusy[^"]*"[^>]*>Thinking hard…/);
    expect(renderToStaticMarkup(createElement(PlayerBanner, base))).not.toContain('badgeBusy');
  });
});
