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

/** A kept id is trusted this long; after that the game is sent again (the server answers with the same id, or keeps it anew). */
export const LINK_ID_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** After a failed upload, shares skip the server this long and go out without a replay link at once. */
export const FAILED_UPLOAD_PAUSE_MS = 60 * 1000;

type Kept = Record<string, { id: string; at: number }>;

function readIds(store: Store | null): Kept {
  try {
    const raw = JSON.parse(store?.getItem(KEY) ?? '{}') as unknown;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const kept: Kept = {};
    for (const [recordId, value] of Object.entries(raw as Record<string, unknown>)) {
      const entry = value as { id?: unknown; at?: unknown } | null;
      if (entry && typeof entry.id === 'string' && typeof entry.at === 'number') kept[recordId] = { id: entry.id, at: entry.at };
    }
    return kept;
  } catch {
    return {};
  }
}

/** The id a link to this game uses, if it has a fresh one. */
export function knownLinkId(record: MatchRecord, store: Store | null = storage(), now: number = Date.now()): string | null {
  if (record.kind === 'online') return record.id;
  const entry = readIds(store)[record.id];
  return entry && now - entry.at < LINK_ID_TTL_MS ? entry.id : null;
}

/** The record id this browser shared under a link id, so the sharer opening their own link keeps their seat. */
export function recordIdForLink(linkId: string, store: Store | null = storage()): string | null {
  for (const [recordId, entry] of Object.entries(readIds(store))) if (entry.id === linkId) return recordId;
  for (const [recordId, id] of madeHere) if (id === linkId) return recordId;
  return null;
}

export function rememberLinkId(recordId: string, linkId: string, store: Store | null = storage(), now: number = Date.now()): void {
  const ids = readIds(store);
  delete ids[recordId];
  ids[recordId] = { id: linkId, at: now };
  const keys = Object.keys(ids);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_KEPT))) delete ids[old];
  try {
    store?.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Storage full or blocked: the next share asks the server again.
  }
}

/** Uploads that failed in this page, by record id, so the next tap does not wait again. */
const failedAt = new Map<string, number>();
/** Ids made in this page, for when storage is blocked: the second tap must not wait again. */
const madeHere = new Map<string, string>();

/**
 * `waited`: this call waited on the server. A share sheet or new tab may then be refused
 * (the tap is too old), and a second tap works at once.
 */
export type LinkId = { id: string; waited: boolean } | { id: null; reason: string; waited: boolean };

const OFFLINE = 'You are offline.';

/**
 * The replay id for a link to this game. A game not on the server yet is sent there first.
 * Offline, or just after a failed try, it answers at once with no id.
 */
export async function linkIdFor(
  record: MatchRecord,
  upload: (record: MatchRecord) => Promise<string> = r => import('./online/sharedReplay').then(m => m.uploadSharedReplay(r)),
  store: Store | null = storage(),
  now: () => number = Date.now,
): Promise<LinkId> {
  const known = knownLinkId(record, store, now()) ?? madeHere.get(record.id);
  if (known) return { id: known, waited: false };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { id: null, reason: OFFLINE, waited: false };
  const failed = failedAt.get(record.id);
  if (failed !== undefined && now() - failed < FAILED_UPLOAD_PAUSE_MS) {
    return { id: null, reason: 'The game server could not be reached.', waited: false };
  }
  try {
    const id = await upload(record);
    failedAt.delete(record.id);
    madeHere.set(record.id, id);
    rememberLinkId(record.id, id, store, now());
    return { id, waited: true };
  } catch (error) {
    failedAt.set(record.id, now());
    return { id: null, reason: (error as Error)?.message || 'The replay could not be shared.', waited: true };
  }
}

/** Tests: forget this page's uploads. */
export function resetFailedUploads(): void {
  failedAt.clear();
  madeHere.clear();
}

/**
 * A copy of a bot, local or Story game that someone shared, opened from its link: the
 * server gave it an id of its own and no seat. It does not count as "watched" for stats,
 * since anyone can make new ones.
 */
export function isSharedCopy(record: MatchRecord): boolean {
  return record.kind !== 'online' && record.seat === null && /^s[A-Za-z0-9_-]{15}$/.test(record.id);
}
