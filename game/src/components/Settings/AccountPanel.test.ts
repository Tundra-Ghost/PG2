import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AccountPanel from './AccountPanel';
import * as connection from './useConnection';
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
  });

  it('says nothing about Discord before the server has answered', () => {
    expect(render(true, false, false)).not.toContain('Discord');
    expect(render(false, false, false)).not.toContain('Discord');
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
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the raw id out of sight behind a copy link where the browser can copy', () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.resolve() } });
    const html = render(true, false);
    expect(html).toContain('Copy account ID');
    expect(html).not.toContain('acc-1');
  });

  it('shows the id to copy by hand where the browser cannot copy', () => {
    vi.stubGlobal('navigator', {});
    const html = render(true, false);
    expect(html).not.toContain('Copy account ID');
    expect(html).toContain('acc-1');
  });
});

it('keeps guest forms available to fill but waits for a connection before submitting', () => {
  const status = vi.spyOn(connection, 'useConnection').mockReturnValue(false);
  try {
    for (const mode of ['signin', 'register'] as const) {
      const html = render(false, true, true, mode);
      expect(html).toContain('Reconnect to sign in');
      expect(html).toContain('Username');
      expect(html).toMatch(/<button type="submit"[^>]*disabled/);
      expect(html).toMatch(/<button[^>]*disabled[^>]*>Sign (in|up) with Discord/);
    }
  } finally {
    status.mockRestore();
  }
});
