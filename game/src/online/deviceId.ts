/**
 * A random id for this browser, sent when connecting to the game server so it can tell two
 * accounts playing from the same device apart (farmGuard.ts, Unstoppable). It says nothing
 * about the player, never leaves with "Export save", and the server keeps only a hash of it in
 * memory. Blocked storage: no id, and the check is skipped.
 */
export const DEVICE_KEY = 'pigeon-chess-device';

export function deviceId(store: Pick<Storage, 'getItem' | 'setItem'> | undefined = typeof localStorage === 'undefined' ? undefined : localStorage): string | undefined {
  try {
    const kept = store?.getItem(DEVICE_KEY);
    if (kept && /^[a-zA-Z0-9-]{8,64}$/.test(kept)) return kept;
    const fresh = crypto.randomUUID();
    store?.setItem(DEVICE_KEY, fresh);
    return store ? fresh : undefined;
  } catch {
    return undefined;
  }
}
