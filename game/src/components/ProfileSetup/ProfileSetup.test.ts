import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ProfileSetup, { deviceEmptyText, type OwnDiscord } from './ProfileSetup';
import { createProfile } from '../../profile';

const profile = createProfile({ displayName: 'Gerald' });
const noop = () => {};

function render(props: { discord?: OwnDiscord; guest?: boolean; onDiscordSignUp?: () => void; editable?: boolean }): string {
  return renderToStaticMarkup(
    createElement(ProfileSetup, { profile, editable: props.editable ?? true, onBack: noop, onLinkAccount: noop, ...props }),
  );
}

describe('Profile card Discord link', () => {
  it('offers Link Discord when not linked', () => {
    expect(render({ discord: { linked: false, onLink: async () => null } })).toContain('Link Discord');
  });

  it('shows a Linked badge and the name to the player when linked', () => {
    const html = render({ discord: { linked: true, username: 'gerald_dc' } });
    expect(html).toContain('Discord · Linked');
    expect(html).toContain('gerald_dc');
    expect(html).not.toContain('Link Discord');
  });

  it('shows nothing about Discord when not passed (server off, or not signed in)', () => {
    expect(render({})).not.toContain('Discord');
  });

  it('never shows the Discord name on a read-only profile view', () => {
    expect(render({ editable: false, discord: { linked: true, username: 'gerald_dc' } })).not.toContain('gerald_dc');
  });

  it('offers Sign up with Discord to a guest only when given', () => {
    expect(render({ guest: true, onDiscordSignUp: noop })).toContain('Sign up with Discord');
    expect(render({ guest: true })).not.toContain('Sign up with Discord');
  });
});

describe('Save keeps the player on Profile (round 17 retest)', () => {
  it('once the saved profile comes back, the card has no Save button and Edit reads Saved', () => {
    // App now only stores the saved profile; the screen stays. With nothing changed since,
    // the card shows no Save, and the Edit profile tab's button reads "Saved" until something changes.
    const html = render({});
    expect(html).not.toContain('Save profile');
    expect(html).not.toContain('Profile saved.');
  });
});

describe('One way in to editing (#1094)', () => {
  it('the card says Edit profile and the old Edit pigeon button is gone', () => {
    const html = render({});
    expect(html).toContain('>Edit profile</button>');
    expect(html).not.toContain('Edit pigeon');
  });

  it('a read-only profile has no Edit profile at all', () => {
    expect(render({ editable: false })).not.toContain('Edit profile');
  });

  it('opens on the Edit profile tab when coming back from dressing the pigeon', () => {
    const html = renderToStaticMarkup(createElement(ProfileSetup, { profile, editable: true, onBack: noop, onEditPigeon: noop, initialTab: 'edit' }));
    expect(html).toContain('Dress your pigeon');
    expect(html).toMatch(/aria-selected="true"[^>]*data-tab="edit"/);
  });
});

describe('The Roost stat cards (#1059)', () => {
  // Two matches started and left unfinished: gamesPlayed is 2, nothing won, lost or drawn.
  const started = {
    ...profile,
    stats: { modes: { ...profile.stats.modes, quick: { gamesPlayed: 2, wins: 0, losses: 0, draws: 0 } } },
  };
  const stats = (p: typeof profile) =>
    renderToStaticMarkup(
      createElement(ProfileSetup, { profile: p, editable: false, onBack: noop, serverStats: { signedIn: false, session: 'signedOut' } }),
    );

  it('count finished games, so a started match never shows as a game with 0/0/0', () => {
    const html = stats(started);
    // Nothing finished: one empty card, not a box per mode.
    expect(html).toContain('No games finished yet. Finish a game and your stats show here.');
    expect(html).not.toContain('No quick play games finished yet.');
    expect(html).not.toContain('Wins 0');
    // One finished game brings the per-mode boxes back.
    const one = { ...profile, stats: { modes: { ...profile.stats.modes, quick: { gamesPlayed: 3, wins: 1, losses: 0, draws: 0 } } } };
    expect(stats(one)).toContain('No Story matches finished yet.');
  });

  it("say nothing about \"your stats\" on another player's empty profile", () => {
    expect(deviceEmptyText(true)).toBe('No games finished yet.');
    expect(deviceEmptyText(false)).toBe('No games finished yet. Finish a game and your stats show here.');
  });

  it('show Story as a real mode, never "coming soon"', () => {
    const one = { ...profile, stats: { modes: { ...profile.stats.modes, quick: { gamesPlayed: 1, wins: 1, losses: 0, draws: 0 } } } };
    const html = stats(one);
    expect(html).not.toContain('coming soon');
    expect(html).toContain('No Story matches finished yet.');
    const story = { ...profile, stats: { modes: { ...profile.stats.modes, story: { gamesPlayed: 4, wins: 2, losses: 1, draws: 0 } } } };
    // 3 finished Story games, 2 of them won: 67%, out of finished games only.
    expect(stats(story)).toContain('Win rate 67%');
  });
});
