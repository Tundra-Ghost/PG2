import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { currentAccount } from './account';
import { sessionState } from './useAccount';
import Friends from '../components/Friends/Friends';
import LinkAccountGate from '../components/LinkAccountGate/LinkAccountGate';
import PlayerStats from '../components/PlayerStats/PlayerStats';
import OngoingGames from '../components/OngoingGames/OngoingGames';
import AccountPanel from '../components/Settings/AccountPanel';
import type { AccountControls } from './useAccount';
import type { SocialControls } from './useSocial';

afterEach(() => vi.unstubAllGlobals());

describe('session state (#1017)', () => {
  it('is checking until ready, then signed in, signed out, or unknown when the check could not reach the server', () => {
    expect(sessionState(false, false, false)).toBe('checking');
    expect(sessionState(true, true, false)).toBe('signedIn');
    expect(sessionState(true, false, false)).toBe('signedOut');
    expect(sessionState(true, false, true)).toBe('unknown');
  });

  it('treats only 401/403 from the session check as signed out; a server error throws', async () => {
    vi.stubGlobal('localStorage', { getItem: () => 'saved-token', setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 401 }));
    await expect(currentAccount()).resolves.toBeNull();
    vi.stubGlobal('fetch', async () => new Response('oops', { status: 500 }));
    await expect(currentAccount()).rejects.toThrow('session check failed: 500');
  });
});

const social = { connected: false, failed: false, listLoaded: false, reconnect: () => {}, list: { friends: [], incoming: [], outgoing: [] }, challenges: [] } as unknown as SocialControls;
const noop = () => {};

describe('signed-in players never see signed-out screens while the session is unknown (#1017)', () => {
  it('Friends: skeleton while checking, error with Retry when unknown, sign-in only when signed out', () => {
    const render = (session: 'checking' | 'unknown' | 'signedOut') =>
      renderToStaticMarkup(createElement(Friends, { account: null, session, onRetrySession: noop, social, onBack: noop, onSignIn: noop, onPlay: noop }));
    expect(render('checking')).toContain('Checking your account…');
    expect(render('checking')).not.toContain('Sign in');
    expect(render('unknown')).toContain('>Retry</button>');
    expect(render('unknown')).not.toContain('Sign in');
    expect(render('signedOut')).toContain('Sign in or create an account');
  });

  it('Play Online: no Link account until the server says signed out', () => {
    const render = (session: 'checking' | 'unknown' | 'signedOut') =>
      renderToStaticMarkup(createElement(LinkAccountGate, { session, onRetrySession: noop, playerName: 'Pidge', onLink: noop, onSignIn: noop, onBack: noop }));
    expect(render('checking')).not.toContain('Link account');
    expect(render('unknown')).not.toContain('Link account');
    expect(render('unknown')).toContain('>Retry</button>');
    expect(render('signedOut')).toContain('Link account');
  });

  it('The Roost stats: no "Sign in" while checking or unknown', () => {
    const render = (session: 'checking' | 'unknown' | 'signedOut') =>
      renderToStaticMarkup(createElement(PlayerStats, { signedIn: false, session, onRetrySession: noop }));
    expect(render('checking')).not.toContain('Sign in');
    expect(render('unknown')).toContain('>Retry</button>');
    expect(render('unknown')).not.toContain('Sign in');
    expect(render('checking')).toContain('Checking your account');
    expect(render('unknown')).toContain('the game server to check your account');
    expect(render('signedOut')).toContain('Sign in to track captures, checks, streaks and personal records.');
  });

  it('Ongoing games: says the online games could not load, not "No games in progress"', () => {
    const html = renderToStaticMarkup(
      createElement(OngoingGames, { games: [], onResume: noop, onAbandon: noop, onBack: noop, onPlay: noop, onlineError: { message: "Can't reach the game server to check your online games.", onRetry: noop } }),
    );
    expect(html).toContain("Can&#x27;t reach the game server to check your online games.");
    expect(html).not.toContain('No games in progress');
  });

  it('Settings > Account: no sign-in, register or Discord forms while checking or unknown', () => {
    const render = (session: 'checking' | 'unknown' | 'signedOut') =>
      renderToStaticMarkup(
        createElement(AccountPanel, {
          controls: {
            account: null,
            ready: session !== 'checking',
            session,
            retrySession: noop,
            notice: null,
            recoveryCode: null,
            emailVerifyToken: null,
            emailResetToken: null,
            features: { discord: true, email: true, known: true },
          } as unknown as AccountControls,
        }),
      );
    for (const session of ['checking', 'unknown'] as const) {
      expect(render(session)).not.toContain('Sign in');
      expect(render(session)).not.toContain('type="password"');
    }
    expect(render('unknown')).toContain('>Retry</button>');
    expect(render('signedOut')).toContain('type="password"');
  });
});

