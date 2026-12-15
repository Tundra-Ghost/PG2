import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PlayerStats from './PlayerStats';

const device = createElement('p', null, 'DEVICE CARD');

describe('My stats with no games on this device', () => {
  it('leaves the device empty card out when signed in, so it never sits under the account numbers', () => {
    const html = renderToStaticMarkup(createElement(PlayerStats, { signedIn: true, deviceEmpty: true, deviceStats: device }));
    expect(html).not.toContain('DEVICE CARD');
  });

  it('shows it when signed out, where it is the only stats there are', () => {
    const html = renderToStaticMarkup(createElement(PlayerStats, { signedIn: false, deviceEmpty: true, deviceStats: device }));
    expect(html).toContain('DEVICE CARD');
  });

  it('keeps the device cards when signed in and this device has games', () => {
    const html = renderToStaticMarkup(createElement(PlayerStats, { signedIn: true, deviceStats: device }));
    expect(html).toContain('DEVICE CARD');
  });
});
