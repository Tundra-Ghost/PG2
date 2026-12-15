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

  it('plays the arrival only on your own "To move" badge', () => {
    const base = { role: 'Player', name: 'Wren', subtitle: 'Player' };
    expect(renderToStaticMarkup(createElement(PlayerBanner, { ...base, badge: 'To move', badgeArrive: true }))).toMatch(/class="[^"]*badgeArrive[^"]*"[^>]*>To move/);
    expect(renderToStaticMarkup(createElement(PlayerBanner, { ...base, badge: 'Waiting', badgeArrive: true }))).not.toContain('badgeArrive');
    expect(renderToStaticMarkup(createElement(PlayerBanner, { ...base, badge: 'To move' }))).not.toContain('badgeArrive');
  });
});
