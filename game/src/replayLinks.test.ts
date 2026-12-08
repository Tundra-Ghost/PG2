import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPLAY_VERSION, type MatchRecord } from '@pigeon-chess/game-core';
import { FAILED_UPLOAD_PAUSE_MS, LINK_ID_TTL_MS, isSharedCopy, knownLinkId, linkIdFor, rememberLinkId, resetFailedUploads } from './replayLinks';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

function record(overrides: Partial<MatchRecord> = {}): MatchRecord {
  return {
    v: REPLAY_VERSION,
    id: 'local-1234567',
    kind: 'bot',
    startedAt: '2026-11-29T10:00:00.000Z',
    finishedAt: '2026-11-29T11:00:00.000Z',
    players: { white: 'Ada', black: 'Chick' },
    seat: 'white',
    prngSeed: 1,
    modifiers: { white: [], black: [] },
    actions: [{ t: 'resign', color: 'black' }],
    status: 'resigned',
    winner: 'white',
    timeControl: 'untimed',
    ...overrides,
  };
}

describe('replay link ids', () => {
  beforeEach(() => resetFailedUploads());
  afterEach(() => vi.unstubAllGlobals());

  it('an online game links by its own id, with no upload', async () => {
    let uploads = 0;
    const store = memory();
    const link = await linkIdFor(record({ kind: 'online', id: 'OnlineGame1234' }), async () => { uploads += 1; return 'x'; }, store);
    expect(link).toEqual({ id: 'OnlineGame1234', waited: false });
    expect(uploads).toBe(0);
  });

  it('a bot game is sent once; the second share uses the kept id at once', async () => {
    let uploads = 0;
    const store = memory();
    const upload = async () => { uploads += 1; return 'sAbcdefghijklmn'; };
    expect(await linkIdFor(record(), upload, store)).toEqual({ id: 'sAbcdefghijklmn', waited: true });
    expect(await linkIdFor(record(), upload, store)).toEqual({ id: 'sAbcdefghijklmn', waited: false });
    expect(uploads).toBe(1);
    expect(knownLinkId(record(), store)).toBe('sAbcdefghijklmn');
  });

  it('a failed upload gives no link and the reason', async () => {
    const link = await linkIdFor(record(), async () => { throw new Error('Too many shares. Try again in an hour.'); }, memory());
    expect(link).toEqual({ id: null, reason: 'Too many shares. Try again in an hour.', waited: true });
  });

  it('after a failed upload, the next share skips the server for a minute', async () => {
    let now = 1_000_000;
    let uploads = 0;
    const failing = async () => { uploads += 1; throw new Error('down'); };
    await linkIdFor(record(), failing, memory(), () => now);
    expect(await linkIdFor(record(), failing, memory(), () => now)).toMatchObject({ id: null, waited: false });
    expect(uploads).toBe(1);
    now += FAILED_UPLOAD_PAUSE_MS + 1;
    await linkIdFor(record(), failing, memory(), () => now);
    expect(uploads).toBe(2);
  });

  it('offline: no wait and no upload', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    let uploads = 0;
    expect(await linkIdFor(record(), async () => { uploads += 1; return 'x'; }, memory())).toMatchObject({ id: null, waited: false });
    expect(uploads).toBe(0);
  });

  it('a kept id is trusted for a week, then the game is sent again', async () => {
    const store = memory();
    rememberLinkId(record().id, 'sOldOldOldOldOld', store, 0);
    expect(knownLinkId(record(), store, LINK_ID_TTL_MS - 1)).toBe('sOldOldOldOldOld');
    expect(knownLinkId(record(), store, LINK_ID_TTL_MS + 1)).toBeNull();
  });

  it('knows a shared copy opened from a link', () => {
    expect(isSharedCopy(record({ id: 'sAbcdefghijklmno', seat: null }))).toBe(true);
    expect(isSharedCopy(record({ id: 'sAbcdefghijklmno', seat: 'white' }))).toBe(false);
    expect(isSharedCopy(record({ id: 'sAbcdefghijklmno', seat: null, kind: 'online' }))).toBe(false);
    expect(isSharedCopy(record({ id: 'local-1234567', seat: null, kind: 'local' }))).toBe(false);
  });

  it('keeps only the newest 200 ids', () => {
    const store = memory();
    for (let i = 0; i < 205; i += 1) rememberLinkId(`r${i}`, `s${i}`, store);
    expect(knownLinkId(record({ id: 'r0' }), store)).toBeNull();
    expect(knownLinkId(record({ id: 'r204' }), store)).toBe('s204');
  });

  it('works with no storage at all', async () => {
    expect(knownLinkId(record(), null)).toBeNull();
    expect(await linkIdFor(record(), async () => 'sAbcdefghijklmn', null)).toEqual({ id: 'sAbcdefghijklmn', waited: true });
  });
});
