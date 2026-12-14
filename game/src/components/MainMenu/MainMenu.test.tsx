import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createProfile } from '../../profile';
import MainMenu from './MainMenu';

const noop = () => {};
const render = (newDots?: ReadonlySet<'skins' | 'scrapbook' | 'story' | 'profile' | 'coach'>) =>
  renderToStaticMarkup(
    createElement(MainMenu, {
      onPlay: noop, onSettings: noop, onProfile: noop, onRoost: noop, onCollection: noop, onScrapbook: noop, onSkins: noop,
      onPuzzles: noop, onStory: noop, onOnline: noop, onFriends: noop, onLinkAccount: noop, onOngoing: noop, onReplays: noop,
      ongoingCount: 0, onTutorial: noop, linked: true, friendsBadge: 0, profile: createProfile({ displayName: 'Coo' }), pigeon: {},
      onPark: noop, newDots,
    }),
  );

/** The markup of one menu card, by its id. */
const card = (html: string, id: string) => html.match(new RegExp(`data-menu-card="${id}"[\\s\\S]*?</button>`))?.[0] ?? '';

describe('list menu unlock dots', () => {
  it('shows no dot without new unlocks', () => {
    const html = render();
    expect(html).not.toContain(' new</span>');
    expect(html).toMatch(/aria-label="Profile: Coo, Level [^"]*"/);
    expect(html).not.toContain('something new');
  });

  it('marks the places with something new, in words for screen readers too', () => {
    const html = render(new Set(['story', 'scrapbook', 'profile', 'coach'] as const));
    expect(card(html, 'story')).toContain(' new</span>');
    expect(card(html, 'scrapbook')).toContain(' new</span>');
    expect(card(html, 'skins')).not.toContain(' new</span>');
    expect(html).toMatch(/aria-label="Profile: Coo, Level [^"]*, something new"/);
    expect(html).toMatch(/How to play<span[^>]*><span[^>]*> new<\/span>/);
  });
});

describe('list menu places', () => {
  const base = {
    onPlay: noop, onSettings: noop, onProfile: noop, onRoost: noop, onCollection: noop, onPuzzles: noop, onStory: noop,
    onOnline: noop, onFriends: noop, onLinkAccount: noop, onOngoing: noop, onReplays: noop, ongoingCount: 0, onTutorial: noop,
    linked: true, friendsBadge: 0, profile: createProfile({ displayName: 'Coo' }), pigeon: {}, onPark: noop,
  };
  const html = (extra: Record<string, unknown> = {}) => renderToStaticMarkup(createElement(MainMenu, { ...base, ...extra }));

  it('reads the profile numbers and says guest when signed out', () => {
    expect(html()).toMatch(/aria-label="Profile: Coo, Level \d+, Elo \d+, [^"]+"/);
    expect(html({ linked: false })).toContain('aria-label="Profile: Coo, guest, Level');
    expect(html({ linked: false })).toContain('Link account');
    expect(html()).not.toContain('Link account');
  });

  it('shows Achievements and Admin only when they can open', () => {
    expect(html()).not.toContain('data-menu-card="achievements"');
    expect(html()).not.toContain('data-menu-card="admin"');
    const both = html({ onAchievements: noop, onAdmin: noop });
    expect(both).toContain('data-menu-card="achievements"');
    expect(both).toContain('data-menu-card="admin"');
  });

  it('shows the Friends count, and says the Discord link opens a new tab', () => {
    expect(html({ friendsBadge: 3 })).toContain('aria-label="3 new"');
    expect(html()).not.toContain(' new"');
    expect(html()).toContain('Discord<span');
    expect(html()).toContain('(opens in a new tab)');
  });
});
