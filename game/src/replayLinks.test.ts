import { describe, expect, it } from 'vitest';
import { REPLAY_VERSION, type MatchRecord } from '@pigeon-chess/game-core';
import { knownLinkId, linkIdFor, rememberLinkId } from './replayLinks';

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
  it('an online game links by its own id, with no upload', async () => {
    let uploads = 0;
    const store = memory();
    const link = await linkIdFor(record({ kind: 'online', id: 'OnlineGame1234' }), async () => { uploads += 1; return 'x'; }, store);
    expect(link).toEqual({ id: 'OnlineGame1234', fresh: false });
    expect(uploads).toBe(0);
  });

  it('a bot game is sent once; the second share uses the kept id at once', async () => {
    let uploads = 0;
    const store = memory();
    const upload = async () => { uploads += 1; return 'sAbcdefghijklmn'; };
    expect(await linkIdFor(record(), upload, store)).toEqual({ id: 'sAbcdefghijklmn', fresh: true });
    expect(await linkIdFor(record(), upload, store)).toEqual({ id: 'sAbcdefghijklmn', fresh: false });
    expect(uploads).toBe(1);
    expect(knownLinkId(record(), store)).toBe('sAbcdefghijklmn');
  });

  it('a failed upload gives no link and the reason', async () => {
    const link = await linkIdFor(record(), async () => { throw new Error('Too many shares. Try again in an hour.'); }, memory());
    expect(link).toEqual({ id: null, reason: 'Too many shares. Try again in an hour.' });
  });

  it('keeps only the newest 200 ids', () => {
    const store = memory();
    for (let i = 0; i < 205; i += 1) rememberLinkId(`r${i}`, `s${i}`, store);
    expect(knownLinkId(record({ id: 'r0' }), store)).toBeNull();
    expect(knownLinkId(record({ id: 'r204' }), store)).toBe('s204');
  });

  it('works with no storage at all', async () => {
    expect(knownLinkId(record(), null)).toBeNull();
    expect(await linkIdFor(record(), async () => 'sAbcdefghijklmn', null)).toEqual({ id: 'sAbcdefghijklmn', fresh: true });
  });
});
