import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AccountPanel from './AccountPanel';
import type { AccountControls } from '../../online/useAccount';

const noop = () => {};

function render(signedIn: boolean, discord: boolean, known = true): string {
  const controls = {
    account: signedIn ? { username: 'Gerald', id: 'acc-1' } : null,
    ready: true,
    waking: false,
    sync: 'synced',
    features: { discord, email: false, known },
    links: signedIn ? { discord: null, hasPassword: true, email: null } : null,
    notice: null,
    recoveryCode: null,
    emailVerifyToken: null,
    emailResetToken: null,
    clearNotice: noop,
    signInWithDiscord: noop,
  } as unknown as AccountControls;
  return renderToStaticMarkup(createElement(AccountPanel, { controls }));
}

describe('Settings > Account Discord row (#568)', () => {
  it('says Discord sign-in is not available yet when the server has no Discord, signed in or out', () => {
    expect(render(true, false)).toContain('Discord sign-in is not available yet');
    expect(render(false, false)).toContain('Discord sign-in is not available yet');
  });

  it('offers Discord when the server has it', () => {
    expect(render(true, true)).toContain('Link it to sign in with Discord');
    expect(render(false, true)).toContain('Sign in with Discord');
    expect(render(true, true)).not.toContain('Discord sign-in is not available yet');
    expect(render(false, true)).not.toContain('Discord sign-in is not available yet');
  });

  it('says nothing about Discord before the server has answered', () => {
    expect(render(true, false, false)).not.toContain('Discord sign-in is not available yet');
    expect(render(false, false, false)).not.toContain('Discord sign-in is not available yet');
  });
});
