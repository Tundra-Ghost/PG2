/**
 * The Prestige Token badge on the Story start (#1087): one count, from the right place.
 * A guest's tokens live on this device. A signed-in player's tokens are the account's
 * (they buy upgrades on the Redemption Tree); tokens from runs played offline stay on
 * this device and are named once, plainly, instead of a second count beside the first.
 */
export interface StoryTokenView {
  /** The number on the badge; null while the account's count is loading or could not load. */
  count: number | null;
  /** "Prestige Token" or "Prestige Tokens". */
  label: string;
  /** One line under the badge, or null. */
  note: string | null;
}

export function storyTokenView(opts: {
  signedIn: boolean;
  /** The account's tokens, once loaded. */
  account: number | null;
  /** This device's tokens (the guest save). */
  device: number;
}): StoryTokenView {
  const count = opts.signedIn ? opts.account : opts.device;
  const label = count === 1 ? 'Prestige Token' : 'Prestige Tokens';
  const offline = opts.signedIn && opts.device > 0
    ? `${opts.device} more from runs played offline ${opts.device === 1 ? 'stays' : 'stay'} on this device.`
    : null;
  return { count, label, note: offline };
}
