import { describe, expect, it } from 'vitest';
import { clearOnlineSeats, forgetSeat, keepSeats, SEAT_KEY, MAX_SAVED, MISSING_GRACE_MS, readSavedSeats, rememberSeat } from './savedGames';

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('saved online seats', () => {
  it('remembers seats newest first without duplicates', () => {
    const store = memoryStore();
    rememberSeat({ roomId: 'AAAAA', token: 't1' }, store);
    rememberSeat({ roomId: 'BBBBB', token: 't2' }, store);
    rememberSeat({ roomId: 'AAAAA', token: 't1' }, store);
    expect(readSavedSeats(store).map(seat => seat.roomId)).toEqual(['AAAAA', 'BBBBB']);
  });

  it('forgets one seat at once, and a seat the server no longer has after the grace time', () => {
    const store = memoryStore();
    rememberSeat({ roomId: 'AAAAA', token: 't1' }, store);
    rememberSeat({ roomId: 'BBBBB', token: 't2' }, store);
    rememberSeat({ roomId: 'CCCCC', token: 't3' }, store);
    forgetSeat('BBBBB', store);
    const start = 1_000_000;
    keepSeats(['CCCCC'], store, start);
    // A missing game keeps its token for a while: it may be restored.
    expect(readSavedSeats(store).map(seat => seat.roomId)).toEqual(['CCCCC', 'AAAAA']);
    keepSeats(['CCCCC'], store, start + MISSING_GRACE_MS - 1);
    expect(readSavedSeats(store).map(seat => seat.roomId)).toEqual(['CCCCC', 'AAAAA']);
    keepSeats(['CCCCC'], store, start + MISSING_GRACE_MS);
    expect(readSavedSeats(store)).toEqual([{ roomId: 'CCCCC', token: 't3' }]);
  });

  it('a game that comes back after going missing keeps its seat', () => {
    const store = memoryStore();
    rememberSeat({ roomId: 'AAAAA', token: 't1' }, store);
    keepSeats([], store, 1_000);
    keepSeats(['AAAAA'], store, 2_000);
    // The missing mark is gone, so a later gap starts the grace time again.
    keepSeats([], store, 2_000 + MISSING_GRACE_MS - 1);
    expect(readSavedSeats(store)).toEqual([{ roomId: 'AAAAA', token: 't1', missingSince: 2_000 + MISSING_GRACE_MS - 1 }]);
  });

  it('keeps as many seats as the server reads', () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_SAVED + 5; i += 1) rememberSeat({ roomId: `R${i}`, token: `t${i}` }, store);
    const seats = readSavedSeats(store);
    expect(seats).toHaveLength(MAX_SAVED);
    expect(seats[0]!.roomId).toBe(`R${MAX_SAVED + 4}`);
  });

  it('ignores damaged storage', () => {
    const store = memoryStore();
    store.setItem('pigeon-chess-online-games', '{oops');
    expect(readSavedSeats(store)).toEqual([]);
  });
});

describe('a new account on this browser (#990)', () => {
  it('forgets the tab\'s 1v1 seat and the saved games, so nobody rejoins another player\'s room', () => {
    const memory = () => {
      const data = new Map<string, string>();
      return { data, store: { removeItem: (key: string) => void data.delete(key) } };
    };
    const session = memory();
    const local = memory();
    session.data.set(SEAT_KEY, '{"roomId":"ABCDE","token":"t"}');
    local.data.set('pigeon-chess-online-games', '[]');
    local.data.set('other', 'kept');
    clearOnlineSeats(() => session.store, () => local.store);
    expect([...session.data.keys()]).toEqual([]);
    expect([...local.data.keys()]).toEqual(['other']);
  });
});
