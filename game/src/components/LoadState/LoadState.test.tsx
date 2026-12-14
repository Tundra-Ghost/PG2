import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LoadError, ScreenSkeleton, Skeleton, loadErrorText } from './LoadState';
import OngoingGames from '../OngoingGames/OngoingGames';

describe('loading skeletons', () => {
  it('tell screen readers what is loading and hide the bars from them', () => {
    const html = renderToStaticMarkup(createElement(Skeleton, { label: 'Loading your stats', shape: 'tiles', count: 4 }));
    expect(html).toContain('role="status"');
    expect(html).toContain('Loading your stats…');
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(1);
  });

  it('draw one row per item in a list', () => {
    const html = renderToStaticMarkup(createElement(Skeleton, { label: 'Loading your friends', shape: 'list', count: 3 }));
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(3);
  });
});

describe('failed loads', () => {
  it('say offline first, then the server message, then a general line', () => {
    expect(loadErrorText('Friends', true, 'Not found.')).toBe("You're offline. Connect to the internet, then try again.");
    expect(loadErrorText('That replay', false, 'That replay was not found.')).toBe('That replay was not found.');
    expect(loadErrorText('Your stats', false)).toBe("Your stats couldn't load. The server may be busy for a moment.");
  });

  it('offer Retry', () => {
    const html = renderToStaticMarkup(createElement(LoadError, { what: 'Records', onRetry: vi.fn() }));
    expect(html).toContain('role="alert"');
    expect(html).toContain('>Retry</button>');
  });
});

describe('Ongoing games while the server is asked', () => {
  const props = { games: [], onResume: vi.fn(), onAbandon: vi.fn(), onBack: vi.fn(), onPlay: vi.fn() };

  it('shows skeleton rows, not "No games in progress"', () => {
    const html = renderToStaticMarkup(createElement(OngoingGames, { ...props, onlineLoading: true }));
    expect(html).toContain('Checking your online games…');
    expect(html).not.toContain('No games in progress');
  });

  it('shows the empty state once the server has answered', () => {
    const html = renderToStaticMarkup(createElement(OngoingGames, { ...props, onlineLoading: false }));
    expect(html).toContain('No games in progress');
  });
});

describe('a screen while its code loads (#1127)', () => {
  it('shows the park panel frame with skeleton bars, never an empty page', () => {
    const html = renderToStaticMarkup(createElement(ScreenSkeleton));
    expect(html).toContain('park-screen');
    expect(html).toContain('park-panel');
    expect(html).toContain('data-screen-skeleton');
    expect(html).toContain('Loading…');
  });

  it('puts the gear in the panel top row, where the loaded screen has it (#1156)', () => {
    const html = renderToStaticMarkup(createElement(ScreenSkeleton));
    expect(html).toContain('park-topbar');
    expect(html).toContain('data-settings-gear="inline"');
    expect(html).not.toContain('data-settings-gear="corner"');
  });

  it('takes the wide or full-page shape when asked, and the plain panel otherwise', () => {
    const plain = renderToStaticMarkup(createElement(ScreenSkeleton));
    const wide = renderToStaticMarkup(createElement(ScreenSkeleton, { layout: 'wide' }));
    const page = renderToStaticMarkup(createElement(ScreenSkeleton, { layout: 'page' }));
    expect(plain).not.toMatch(/_wide_|_page_/);
    expect(wide).toMatch(/_wide_/);
    expect(wide).not.toMatch(/_page_/);
    expect(page).toMatch(/_wide_/);
    expect(page).toMatch(/_page_/);
    expect(renderToStaticMarkup(createElement(ScreenSkeleton, { layout: 'wideDesktop' }))).toMatch(/_wideDesktop_/);
  });
});
