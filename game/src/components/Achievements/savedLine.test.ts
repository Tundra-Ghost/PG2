import { describe, expect, it } from 'vitest';
import { savedLine } from './AchievementsScreen';

describe('the Achievements saved line', () => {
  it('says the account keeps them once the player is signed in', () => {
    expect(savedLine('signedIn')).toBe('Saved on your account.');
  });

  it('asks to sign in only when the player is known to be signed out', () => {
    expect(savedLine('signedOut')).toBe('Saved on this device. Sign in to keep them on every device.');
  });

  it('says nothing while the session is checked or the server is down', () => {
    expect(savedLine('checking')).toBe('');
    expect(savedLine('unknown')).toBe('');
  });
});
