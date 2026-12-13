import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AccountPanel from './AccountPanel';
import type { AccountControls } from '../../online/useAccount';

const noop = () => {};

function render(signedIn: boolean, discord: boolean, known = true, startMode: 'signin' | 'register' = 'signin'): string {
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
  return renderToStaticMarkup(createElement(AccountPanel, { controls, startMode }));
}

describe('Settings > Account Discord row (#568, #1020)', () => {
  it('leaves Discord and Email out while the server has neither, signed in or out', () => {
    for (const html of [render(true, false), render(false, false), render(false, false, true, 'register')]) {
      expect(html).not.toContain('not available yet');
      expect(html).not.toContain('Discord');
      expect(html).not.toMatch(/>Email</);
    }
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

describe('Sign-up form Discord option', () => {
  it('offers Sign up with Discord as the quick option and says what each path does', () => {
    const html = render(false, true, true, 'register');
    expect(html).toContain('Sign up with Discord');
    expect(html).toContain('Creates your account from Discord');
    expect(html).toContain('Makes a password account. You can link Discord later');
    expect(html.indexOf('Sign up with Discord')).toBeLessThan(html.indexOf('Username'));
  });

  it('hides it when the server has no Discord', () => {
    const html = render(false, false, true, 'register');
    expect(html).not.toContain('Sign up with Discord');
    expect(html).not.toContain('link Discord later');
  });
});

describe('Settings > Account id (#1020)', () => {
  it('keeps the raw id out of sight behind a copy link', () => {
    const html = render(true, false);
    expect(html).toContain('Copy account ID');
    expect(html).not.toContain('acc-1');
  });
});
