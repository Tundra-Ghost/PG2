import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ParkMenu, { coachTarget, hasFrame, nameParts, type ParkMenuProps } from './ParkMenu';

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
  it('lists Achievements, Scrapbook and Replays first in the More sheet, and keeps List menu last', () => {
    const html = render({}, { onAchievements: noop, onScrapbook: noop });
    const sheet = html.slice(html.indexOf('id="park-more"'));
    const items = [...sheet.matchAll(/<button[^>]*>(?:<svg.*?<\/svg>)?\s*([^<]+)<\/button>/g)].map(m => m[1].trim());
    expect(items[0]).toBe('Close');
    expect(items.slice(1, 4)).toEqual(['Achievements', 'Scrapbook', 'Replays']);
    expect(items[items.length - 1]).toBe('List menu');
    // Two labelled groups of tiles.
    expect(sheet).toMatch(/role="group" aria-labelledby="park-more-yours"/);
    expect(sheet).toMatch(/role="group" aria-labelledby="park-more-help"/);
    expect(sheet).toContain('>Your things</h3>');
    expect(sheet).toContain('>Help and account</h3>');
    // The lawn objects carry the phone-only class that hides them in portrait.
    const lawn = html.slice(html.indexOf('aria-label="Park"'));
    for (const id of ['o_notice', 'o_stump', 'o_lost']) {
      expect(lawn).toMatch(new RegExp(`class="[^"]*${id}[^"]*phoneMore`));
    }
  });

  it('puts Play, Campaign and Online in the dock, each once', () => {
    const html = render({});
    const dock = html.slice(html.indexOf('aria-label="Main"'), html.indexOf('</nav>', html.indexOf('aria-label="Main"')));
    expect([...dock.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map(m => m[1])).toEqual(['Play', 'Campaign', 'Online']);
  });

  it('provides a direct route back from Explore park', () => {
    expect(render({}, { onClubhouse: () => {} })).toContain('aria-label="Back to Clubhouse"');
  });

  it('opens More as a dialog sheet from a named icon button', () => {
    const html = render({});
    expect(html).toMatch(/<button[^>]*aria-label="More"[^>]*data-park-more-button/);
    expect(html).toMatch(/role="dialog" aria-modal="true" aria-labelledby="park-more-title" hidden=""/);
  });
});

describe('Park menu player card', () => {
  it('draws the plain default frame only when no earned frame is drawn', () => {
    expect(render({})).toContain('default-frame');
    expect(render({ frame: 'frame:bronze' })).not.toContain('default-frame');
    // A frame id with no art draws nothing, so the default stays.
    expect(hasFrame({ frame: 'frame:no_such_frame' })).toBe(false);
    expect(hasFrame({ frame: 'frame:bronze' })).toBe(true);
  });
});

describe('Park "New here?" wiring (first-time audit)', () => {
  it('hides the Coach red dot while the player is new', () => {
    const html = render({}, { newHere: true, onNewHere: noop, coachDot: true, newDots: new Set(['coach']) });
    const at = html.indexOf('aria-label="New here? Learn to play. Opens the Coach."');
    expect(at).toBeGreaterThan(-1);
    const coach = html.slice(at, html.indexOf('</button>', at));
    expect(coach).not.toContain(' new</span>');
  });

  it('turns the Coach sign into "New here? / Learn to play" and names the button for it', () => {
    const html = render({}, { newHere: true, onNewHere: noop });
    const at = html.indexOf('aria-label="New here? Learn to play. Opens the Coach."');
    const coach = html.slice(at, html.indexOf('</button>', at));
    expect(coach).toMatch(/>New here\?<\/span>/);
    expect(coach).toContain('>Learn to play</span>');
    expect(coach).not.toMatch(/>Coach</);
  });

  it('keeps the plain Coach sign, with no extra name, for everyone else', () => {
    const html = render({}, { newHere: false });
    expect(html).not.toContain('New here?');
    expect(html).toMatch(/>Coach</);
  });

  it('shows the dot again once the player is no longer new', () => {
    const html = render({}, { newHere: false, coachDot: true });
    const at = html.indexOf('>Coach');
    expect(html.slice(at, html.indexOf('</button>', at))).toContain(' new</span>');
  });
});

describe('a tap on the Coach', () => {
  it('opens the first lesson while the player is new, and the Coach otherwise', () => {
    const onNewHere = () => {};
    const onTutorial = () => {};
    expect(coachTarget({ newHere: true, onNewHere, onTutorial })).toBe(onNewHere);
    expect(coachTarget({ newHere: false, onNewHere, onTutorial })).toBe(onTutorial);
    expect(coachTarget({ newHere: true, onTutorial })).toBe(onTutorial);
  });
});
