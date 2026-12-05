import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ParkMenu, { nameParts, type ParkMenuProps } from './ParkMenu';

const noop = () => {};

function render(pigeon: Partial<Record<string, string>>, extra: Partial<ParkMenuProps> = {}) {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }) });
  const props = {
    onPlay: noop, onStory: noop, onPuzzles: noop, onOnline: noop, onFriends: noop, onReplays: noop, onSettings: noop,
    onCollection: noop, onOngoing: noop, ongoingCount: 0, onList: noop, onProfile: noop, onStats: noop, onTutorial: noop,
    profileName: 'Gerald', pigeon, friendsBadge: 0, ...extra,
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

describe('Park menu name', () => {
  it('keeps the number at the end of a name in one piece (#632)', () => {
    const html = renderToStaticMarkup(createElement('span', null, nameParts('BoldWing5304')));
    expect(html).toMatch(/^<span>Bold<wbr\/>Wing<wbr\/><span class="[^"]*">5304<\/span><\/span>$/);
    expect(renderToStaticMarkup(createElement('span', null, nameParts('Gerald')))).toBe('<span>Gerald</span>');
    expect(renderToStaticMarkup(createElement('span', null, nameParts('1234')))).toBe('<span>1234</span>');
    // A very long number is not held on one line, so it can still wrap.
    expect(renderToStaticMarkup(createElement('span', null, nameParts('Bob123456789')))).toBe('<span>Bob<wbr/>123456789</span>');
  });
});

describe('Park menu on phones in portrait', () => {
  it('moves Achievements, Scrapbook and Replays into the top of More, and keeps List menu', () => {
    const html = render({}, { onAchievements: noop, onScrapbook: noop });
    const more = html.slice(html.indexOf('id="park-more"'), html.indexOf('</header>'));
    const items = [...more.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map(m => m[1]);
    expect(items.slice(0, 3)).toEqual(['Achievements', 'Scrapbook', 'Replays']);
    expect(items).toContain('List menu');
    // The lawn objects carry the phone-only class that hides them in portrait.
    const lawn = html.slice(html.indexOf('aria-label="Park"'));
    for (const id of ['o_notice', 'o_stump', 'o_lost']) {
      expect(lawn).toMatch(new RegExp(`class="[^"]*${id}[^"]*phoneMore`));
    }
  });
});
