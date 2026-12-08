import type { MatchRecord } from './gameCoreLite';

/**
 * Which server replay id each shared bot, local or Story game got, by the record's own id.
 * Kept in this browser, so sharing the same game again is instant (the server would give
 * the same id anyway). Online games need none: their id is the server's already.
 */
const KEY = 'pg2-shared-replay-ids';
const MAX_KEPT = 200;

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

function readIds(store: Store | null): Record<string, string> {
  try {
    const raw = JSON.parse(store?.getItem(KEY) ?? '{}') as unknown;
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** The id a link to this game uses, if it has one yet. */
export function knownLinkId(record: MatchRecord, store: Store | null = storage()): string | null {
  if (record.kind === 'online') return record.id;
  const id = readIds(store)[record.id];
  return typeof id === 'string' ? id : null;
}

export function rememberLinkId(recordId: string, linkId: string, store: Store | null = storage()): void {
  const ids = readIds(store);
  delete ids[recordId];
  ids[recordId] = linkId;
  const keys = Object.keys(ids);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_KEPT))) delete ids[old];
  try {
    store?.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Storage full or blocked: the next share asks the server again.
  }
}

export type LinkId = { id: string; fresh: boolean } | { id: null; reason: string };

/**
 * The replay id for a link to this game. A game not on the server yet is sent there first.
 * `fresh` is true when that took a trip to the server: a share sheet may then refuse to open
 * (the tap is too old), and a second tap works at once.
 */
export async function linkIdFor(
  record: MatchRecord,
  upload: (record: MatchRecord) => Promise<string> = r => import('./online/sharedReplay').then(m => m.uploadSharedReplay(r)),
  store: Store | null = storage(),
): Promise<LinkId> {
  const known = knownLinkId(record, store);
  if (known) return { id: known, fresh: false };
  try {
    const id = await upload(record);
    rememberLinkId(record.id, id, store);
    return { id, fresh: true };
  } catch (error) {
    return { id: null, reason: (error as Error)?.message || 'The replay could not be shared.' };
  }
}
