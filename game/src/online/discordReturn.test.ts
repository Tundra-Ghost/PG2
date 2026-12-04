import { afterEach, describe, expect, it, vi } from 'vitest';
import { discordSignInURL, takeAccountReturn } from './account';

afterEach(() => vi.unstubAllGlobals());

/** A browser tab at `href`, with this tab's sessionStorage. */
function tab(href: string) {
  const url = new URL(href);
  const store = new Map<string, string>();
  const replaced: string[] = [];
  vi.stubGlobal('window', {
    location: url,
    history: { state: null, replaceState: (_s: unknown, _t: string, next: string) => replaced.push(next) },
  });
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return { url, replaced, store };
}

/** Starts a sign-in in this tab and returns the nonce it sent. */
function startSignIn() {
  return new URL(discordSignInURL('Guest')).searchParams.get('nonce')!;
}

describe('takeAccountReturn: Discord', () => {
  it('ignores pages that are not a Discord return', () => {
    const { replaced } = tab('https://pigeonchess.app/play/settings#something');
    expect(takeAccountReturn()).toBeNull();
    expect(replaced).toEqual([]);
  });

  it('returns a sign-in code with the nonce this tab started, and clears the address bar', () => {
    const { url, replaced } = tab('https://pigeonchess.app/play/settings');
    const nonce = startSignIn();
    expect(nonce).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    url.hash = '#discord-code=abc';
    expect(takeAccountReturn()).toEqual({ kind: 'discord-code', code: 'abc', nonce });
    expect(replaced).toEqual(['/play/settings']);
    // The nonce is used up.
    url.hash = '#discord-code=abc';
    expect(takeAccountReturn()).toMatchObject({ kind: 'notice', error: true });
  });

  it('refuses a code or link message this tab did not start', () => {
    const { url } = tab('https://pigeonchess.app/play/settings#discord-code=planted');
    expect(takeAccountReturn()).toEqual({ kind: 'notice', error: true, text: expect.stringMatching(/not started on this device/) });
    url.hash = '#discord-linked=someone-elses-nonce-123';
    startSignIn();
    url.hash = '#discord-linked=someone-elses-nonce-123';
    expect(takeAccountReturn()).toEqual({ kind: 'notice', error: true, text: expect.stringMatching(/not started on this device/) });
  });

  it('accepts a link message carrying its own nonce', () => {
    const { url } = tab('https://pigeonchess.app/play/settings');
    const nonce = startSignIn();
    url.hash = `#discord-linked=${nonce}`;
    expect(takeAccountReturn()).toEqual({ kind: 'notice', error: false, text: expect.stringMatching(/Discord is linked/) });
  });

  it('shows only known error texts, never text from the link', () => {
    const { url } = tab('https://pigeonchess.app/play/settings#discord-error=cancelled');
    expect(takeAccountReturn()).toEqual({ kind: 'notice', error: true, text: 'Discord sign-in was cancelled.' });
    url.hash = '#discord-error=Your%20account%20was%20hacked';
    expect(takeAccountReturn()).toEqual({ kind: 'notice', error: true, text: 'Discord sign-in did not work. Try again.' });
  });
});

describe('takeAccountReturn: email links', () => {
  it('reads a confirmed email, a reset link and known error codes only', () => {
    const { url, replaced } = tab('https://pigeonchess.app/play/settings#email-verified=1');
    expect(takeAccountReturn()).toEqual({ kind: 'notice', error: false, text: 'Your email is confirmed.' });
    expect(replaced).toEqual(['/play/settings']);
    url.hash = '#email-reset=tok123';
    expect(takeAccountReturn()).toEqual({ kind: 'email-reset', token: 'tok123' });
    url.hash = '#email-error=expired';
    expect(takeAccountReturn()).toMatchObject({ kind: 'notice', error: true, text: expect.stringMatching(/expired/) });
    url.hash = '#email-error=Send%20us%20your%20password';
    expect(takeAccountReturn()).toEqual({ kind: 'notice', error: true, text: 'That link did not work. Try again.' });
  });
});
