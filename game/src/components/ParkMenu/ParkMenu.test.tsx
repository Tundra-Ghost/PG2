import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ParkMenu, { type ParkMenuProps } from './ParkMenu';

const noop = () => {};

function render(pigeon: Partial<Record<string, string>>) {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }) });
  const props = {
    onPlay: noop, onStory: noop, onPuzzles: noop, onOnline: noop, onFriends: noop, onReplays: noop, onSettings: noop,
    onCollection: noop, onOngoing: noop, ongoingCount: 0, onList: noop, onProfile: noop, onStats: noop, onTutorial: noop,
    profileName: 'Gerald', pigeon, friendsBadge: 0,
  } as ParkMenuProps;
  try {
    return renderToStaticMarkup(createElement(ParkMenu, props));
  } finally {
    vi.unstubAllGlobals();
  }
}

describe('Park menu corner', () => {
  it('shows the pigeon and name in one Profile button, ahead of the header', () => {
    const html = render({});
    expect(html).toContain('aria-label="Profile: Gerald"');
    expect(html.indexOf('Profile: Gerald')).toBeLessThan(html.indexOf('<header'));
    // The default pigeon draws even when the player never edited it.
    const corner = html.slice(html.indexOf('Profile: Gerald'), html.indexOf('<header'));
    expect(corner).toContain('<image');
    // The name sign left the board.
    const header = html.slice(html.indexOf('<header'), html.indexOf('</header>'));
    expect(header).not.toContain('Gerald');
  });
});
