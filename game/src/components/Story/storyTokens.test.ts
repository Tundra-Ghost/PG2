import { describe, expect, it } from 'vitest';
import { storyTokenView } from './storyTokens';

describe('the Story start token badge (#1087)', () => {
  it('shows a guest their device tokens', () => {
    expect(storyTokenView({ signedIn: false, account: null, device: 3 })).toEqual({ count: 3, label: 'Prestige Tokens' });
    expect(storyTokenView({ signedIn: false, account: null, device: 1 }).label).toBe('Prestige Token');
  });

  it("shows a signed-in player the account's tokens only, never the device's count", () => {
    expect(storyTokenView({ signedIn: true, account: 7, device: 0 })).toEqual({ count: 7, label: 'Prestige Tokens' });
    // The device copy also counts server-checked runs: never a second number beside the account's.
    expect(storyTokenView({ signedIn: true, account: 7, device: 5 })).toEqual({ count: 7, label: 'Prestige Tokens' });
  });

  it('waits for the account count instead of showing the device count', () => {
    expect(storyTokenView({ signedIn: true, account: null, device: 4 }).count).toBeNull();
  });
});
