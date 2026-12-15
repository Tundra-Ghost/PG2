import { describe, expect, it } from 'vitest';
import { savedLine } from './savedLine';

describe('the saved line on Achievements, Scrapbook and Skins', () => {
  it('says the account keeps them once the player is signed in', () => {
    expect(savedLine('signedIn', 'them')).toBe('Saved on your account.');
  });

  it('asks to sign in only when the player is known to be signed out', () => {
    expect(savedLine('signedOut', 'them')).toBe('Saved on this device. Sign in to keep them on every device.');
    expect(savedLine('signedOut', 'it')).toBe('Saved on this device. Sign in to keep it on every device.');
  });

  it('says nothing while the session is checked or the server is down', () => {
    expect(savedLine('checking', 'it')).toBe('');
    expect(savedLine('unknown', 'it')).toBe('');
  });
});
