import { afterEach, describe, expect, it, vi } from 'vitest';
import { discordSignInURL, takeDiscordReturn } from './account';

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

describe('takeDiscordReturn', () => {
  it('ignores pages that are not a Discord return', () => {
    const { replaced } = tab('https://pigeonchess.app/play/settings#something');
    expect(takeDiscordReturn()).toBeNull();
    expect(replaced).toEqual([]);
  });

  it('returns a sign-in code with the nonce this tab started, and clears the address bar', () => {
    const { url, replaced } = tab('https://pigeonchess.app/play/settings');
    const nonce = startSignIn();
    expect(nonce).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    url.hash = '#discord-code=abc';
    expect(takeDiscordReturn()).toEqual({ code: 'abc', nonce });
    expect(replaced).toEqual(['/play/settings']);
    // The nonce is used up.
    url.hash = '#discord-code=abc';
    expect(takeDiscordReturn()).toHaveProperty('error');
  });

  it('refuses a code or link message this tab did not start', () => {
    const { url } = tab('https://pigeonchess.app/play/settings#discord-code=planted');
    expect(takeDiscordReturn()).toEqual({ error: expect.stringMatching(/not started on this device/) });
    url.hash = '#discord-linked=someone-elses-nonce-123';
    startSignIn();
    url.hash = '#discord-linked=someone-elses-nonce-123';
    expect(takeDiscordReturn()).toEqual({ error: expect.stringMatching(/not started on this device/) });
  });

  it('accepts a link message carrying its own nonce', () => {
    const { url } = tab('https://pigeonchess.app/play/settings');
    const nonce = startSignIn();
    url.hash = `#discord-linked=${nonce}`;
    expect(takeDiscordReturn()).toEqual({ linked: true });
  });

  it('shows only known error texts, never text from the link', () => {
    const { url } = tab('https://pigeonchess.app/play/settings#discord-error=cancelled');
    expect(takeDiscordReturn()).toEqual({ error: 'Discord sign-in was cancelled.' });
    url.hash = '#discord-error=Your%20account%20was%20hacked';
    expect(takeDiscordReturn()).toEqual({ error: 'Discord sign-in did not work. Try again.' });
  });
});
