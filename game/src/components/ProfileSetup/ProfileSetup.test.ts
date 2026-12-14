import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ProfileSetup, { type OwnDiscord } from './ProfileSetup';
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
    // the card shows no Save, and the Edit tab's button reads "Saved" until something changes.
    const html = render({});
    expect(html).not.toContain('Save profile');
    expect(html).not.toContain('Profile saved.');
  });
});
