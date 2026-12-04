/**
 * Cards with a Style or Quirk the level-up list opened and the player has not
 * looked at yet (docs/design/modifier-upgrades.md 6.1). The Scrapbook marks
 * them "New pick". Kept in this browser only: it is a reminder, not a save.
 * The mark goes when the player opens the card from the list or changes its
 * Style or Quirk.
 */
const KEY = 'pg2-new-picks';

interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function storage(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readNewPicks(store: Store | null = storage()): string[] {
  try {
    const raw = JSON.parse(store?.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string').slice(0, 200) : [];
  } catch {
    return [];
  }
}

function write(ids: string[], store: Store | null): void {
  try {
    store?.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Storage blocked: the mark just does not show.
  }
}

export function addNewPicks(ids: readonly string[], store: Store | null = storage()): void {
  if (ids.length === 0) return;
  write([...new Set([...readNewPicks(store), ...ids])], store);
}

export function clearNewPick(id: string, store: Store | null = storage()): void {
  const current = readNewPicks(store);
  if (current.includes(id)) write(current.filter(other => other !== id), store);
}
