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
    expect(html).toContain('aria-label="Profile: Coo"');
  });

  it('marks the places with something new, in words for screen readers too', () => {
    const html = render(new Set(['story', 'scrapbook', 'profile', 'coach'] as const));
    expect(card(html, 'story')).toContain(' new</span>');
    expect(card(html, 'scrapbook')).toContain(' new</span>');
    expect(card(html, 'skins')).not.toContain(' new</span>');
    expect(html).toContain('aria-label="Profile: Coo, something new"');
    expect(html).toMatch(/How to play<span[^>]*><span[^>]*> new<\/span>/);
  });
});
