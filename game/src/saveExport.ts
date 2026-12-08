/**
 * "Export save" (Settings > Account): every Pigeon Chess key in this
 * browser's localStorage in one JSON file, so the Godot app can import a
 * guest's progress (docs/godot/06-testing-ci-and-migration.md 6.5).
 *
 * It takes every key that starts with `pg2-` or `pigeon-chess`, so a new
 * store (like the mid-match Story save) is included without a change here.
 * Values are the raw stored strings, exactly as the web game keeps them.
 * Secrets are left out: a save file gets shared, a token must not. That is
 * the sign-in token and the online seat tokens (they prove a seat in a game).
 */

export const SAVE_FORMAT = 'pigeon-chess-save';
export const SAVE_VERSION = 1;
import { TEAM_SEAT_KEY } from './online/teamSeatStore';
import { DEVICE_KEY } from './online/deviceId';

export const SAVE_FILE_NAME = 'pigeon-chess-save.json';

/**
 * Keys never written to the file. The export picks keys by prefix, so any new
 * store that keeps a secret (a token, a password) must be added here.
 */
export const SAVE_EXCLUDED_KEYS: readonly string[] = ['pigeon-chess-session', 'pigeon-chess-online-games', TEAM_SEAT_KEY, DEVICE_KEY];

export interface SaveExport {
  format: typeof SAVE_FORMAT;
  v: number;
  exportedAt: string;
  /** localStorage key → its raw string value. */
  keys: Record<string, string>;
}

export function isSaveKey(key: string): boolean {
  return (key.startsWith('pg2-') || key.startsWith('pigeon-chess')) && !SAVE_EXCLUDED_KEYS.includes(key);
}

/** The save file's contents for this storage, keys sorted. */
export function buildSaveExport(store: Storage, now: Date = new Date()): SaveExport {
  const names: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key !== null && isSaveKey(key)) names.push(key);
  }
  names.sort();
  const keys: Record<string, string> = {};
  for (const key of names) {
    const value = store.getItem(key);
    if (value !== null) keys[key] = value;
  }
  return { format: SAVE_FORMAT, v: SAVE_VERSION, exportedAt: now.toISOString(), keys };
}

/** Downloads the save file. Returns false if the browser blocked storage or the download. */
export function downloadSave(): boolean {
  try {
    const save = buildSaveExport(window.localStorage);
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = SAVE_FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
