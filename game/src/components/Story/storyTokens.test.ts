import { describe, expect, it } from 'vitest';
import { storyTokenView } from './storyTokens';

describe('the Story start token badge (#1087)', () => {
  it('shows a guest their device tokens, with no second line', () => {
    expect(storyTokenView({ signedIn: false, account: null, device: 3 })).toEqual({ count: 3, label: 'Prestige Tokens', note: null });
    expect(storyTokenView({ signedIn: false, account: null, device: 1 }).label).toBe('Prestige Token');
  });

  it("shows a signed-in player the account's tokens, never the device's 0", () => {
    expect(storyTokenView({ signedIn: true, account: 7, device: 0 })).toEqual({ count: 7, label: 'Prestige Tokens', note: null });
  });

  it('waits for the account count instead of showing the device count', () => {
    expect(storyTokenView({ signedIn: true, account: null, device: 0 }).count).toBeNull();
  });

  it('names offline-run tokens once, plainly, as staying on this device', () => {
    expect(storyTokenView({ signedIn: true, account: 7, device: 2 }).note).toBe('2 more from runs played offline stay on this device.');
    expect(storyTokenView({ signedIn: true, account: 7, device: 1 }).note).toBe('1 more from runs played offline stays on this device.');
  });
});
