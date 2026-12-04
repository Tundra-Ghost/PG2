/**
 * The "Pigeon Chess is moving" notice (docs/godot/06-testing-ci-and-migration.md 6.5).
 *
 * OFF until the owner turns it on: set MOVING_NOTICE_ON to true and deploy.
 * Dev builds can preview it with `?moving` in the address.
 */
export const MOVING_NOTICE_ON = false;

const DISMISS_KEY = 'pg2-moving-notice';

export function movingNoticeEnabled(search: string = typeof window === 'undefined' ? '' : window.location.search, dev: boolean = import.meta.env?.DEV ?? false): boolean {
  return MOVING_NOTICE_ON || (dev && new URLSearchParams(search).has('moving'));
}

/** True once the player closed it on this device. */
export function movingNoticeDismissed(store: Storage | null = safeStorage()): boolean {
  try {
    return store?.getItem(DISMISS_KEY) === 'dismissed';
  } catch {
    return false;
  }
}

export function dismissMovingNotice(store: Storage | null = safeStorage()): void {
  try {
    store?.setItem(DISMISS_KEY, 'dismissed');
  } catch {
    // Storage blocked: it shows again next load, which is fine.
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}
