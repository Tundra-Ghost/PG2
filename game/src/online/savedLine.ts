import type { SessionState } from './useAccount';

/**
 * Where progress is kept, as a sentence for a screen's lede. Asks to sign in only once the
 * player is known to be signed out; says nothing while the session is still being checked or
 * the server can't be reached, so a signed-in player is never told to sign in.
 * `what` is the word for the things kept: "them" for achievements, "it" for a collection.
 */
export function savedLine(session: SessionState, what: 'them' | 'it'): string {
  if (session === 'signedIn') return 'Saved on your account.';
  if (session === 'signedOut') return `Saved on this device. Sign in to keep ${what} on every device.`;
  return '';
}
