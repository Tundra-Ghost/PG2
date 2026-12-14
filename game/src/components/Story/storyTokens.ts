/**
 * The Prestige Token badge on the Story start (#1087): one count, from the right place.
 * A guest's tokens live on this device. A signed-in player's tokens are the account's (they
 * buy upgrades on the Redemption Tree). The device copy also counts server-checked runs,
 * so it is never shown beside the account's: one number, no second line.
 */
export interface StoryTokenView {
  /** The number on the badge; null while the account's count is loading or could not load. */
  count: number | null;
  /** "Prestige Token" or "Prestige Tokens". */
  label: string;
}

export function storyTokenView(opts: {
  signedIn: boolean;
  /** The account's tokens, once loaded. */
  account: number | null;
  /** This device's tokens (the guest save). */
  device: number;
}): StoryTokenView {
  const count = opts.signedIn ? opts.account : opts.device;
  return { count, label: count === 1 ? 'Prestige Token' : 'Prestige Tokens' };
}
