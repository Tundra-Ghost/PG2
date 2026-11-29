/** Achievements the player pinned to track (#275), at most MAX_PINS. Kept on this device. */
export const PINS_KEY = 'pg2-achievement-pins';
export const MAX_PINS = 3;

interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function storage(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readPins(store: KeyValueStore | null = storage()): string[] {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(PINS_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string').slice(0, MAX_PINS) : [];
  } catch {
    return [];
  }
}

export function writePins(pins: string[], store: KeyValueStore | null = storage()): void {
  try {
    store?.setItem(PINS_KEY, JSON.stringify(pins.slice(0, MAX_PINS)));
  } catch {
    // Storage blocked: pins last until the tab closes.
  }
}

/** Pins or unpins one. A fourth pin is refused (the list comes back unchanged). */
export function togglePin(pins: string[], id: string): string[] {
  if (pins.includes(id)) return pins.filter(pin => pin !== id);
  return pins.length >= MAX_PINS ? pins : [...pins, id];
}
