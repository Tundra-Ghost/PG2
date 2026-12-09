import type { SeatRef } from '@pigeon-chess/game-core';

/**
 * Seats this browser holds in online games, kept in localStorage so a game
 * can be picked up again days later. The token is what proves the seat.
 */
const SAVED_KEY = 'pigeon-chess-online-games';
/** As many as the server reads in one list request (rooms.ts summaries). */
export const MAX_SAVED = 50;
/**
 * A seat the server stops listing is kept this long before it is dropped. A game can go
 * missing for a while (a save that failed to load and is being restored) and come back;
 * without its token a guest could never get back in. Matches the server's room expiry.
 */
export const MISSING_GRACE_MS = 14 * 24 * 60 * 60 * 1000;

/** A saved seat, with when the server first stopped listing it. */
type SavedSeat = SeatRef & { missingSince?: number };

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): KeyValueStore | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

export function readSavedSeats(store: KeyValueStore | null = storage()): SeatRef[] {
  try {
    const raw = store?.getItem(SAVED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (seat): seat is SeatRef => typeof seat?.roomId === 'string' && typeof seat?.token === 'string',
    );
  } catch {
    return [];
  }
}

function write(seats: SeatRef[], store: KeyValueStore | null): void {
  try {
    store?.setItem(SAVED_KEY, JSON.stringify(seats));
  } catch {
    // Storage blocked: games can still be played, just not resumed later.
  }
}

/** Adds or refreshes a seat. The newest seat goes first. */
export function rememberSeat(seat: SeatRef, store: KeyValueStore | null = storage()): SeatRef[] {
  const rest = readSavedSeats(store).filter(saved => saved.roomId !== seat.roomId);
  const next = [{ roomId: seat.roomId, token: seat.token }, ...rest].slice(0, MAX_SAVED);
  write(next, store);
  return next;
}

export function forgetSeat(roomId: string, store: KeyValueStore | null = storage()): SeatRef[] {
  const next = readSavedSeats(store).filter(saved => saved.roomId !== roomId);
  write(next, store);
  return next;
}

/** True for a seat the server has stopped listing: kept in case the game comes back, but not shown as playable. */
export function isMissingSeat(seat: SeatRef): boolean {
  return typeof (seat as SavedSeat).missingSince === 'number';
}

/**
 * Marks seats the server no longer lists, and drops them only once they have been
 * missing for MISSING_GRACE_MS. A seat the server lists again is unmarked.
 */
export function keepSeats(roomIds: string[], store: KeyValueStore | null = storage(), now: number = Date.now()): SeatRef[] {
  const listed = new Set(roomIds);
  const next: SavedSeat[] = [];
  for (const saved of readSavedSeats(store) as SavedSeat[]) {
    const seat = { roomId: saved.roomId, token: saved.token };
    if (listed.has(saved.roomId)) {
      next.push(seat);
      continue;
    }
    const since = typeof saved.missingSince === 'number' && saved.missingSince <= now ? saved.missingSince : now;
    if (now - since < MISSING_GRACE_MS) next.push({ ...seat, missingSince: since });
  }
  write(next, store);
  return next;
}

/** The game this tab is showing (sessionStorage), so a reload drops you back into it. */
export const SEAT_KEY = 'pigeon-chess-online-seat';

/**
 * Forgets every 1v1 seat this browser holds: the tab's seat and the saved games list.
 * Run when the account changes, as for 2v1 (#815): a seat belongs to whoever played before,
 * and its room would show them that player's game and Card Mastery (#990).
 */
export function clearOnlineSeats(
  session: () => Pick<Storage, 'removeItem'> | undefined = () => sessionStorage,
  local: () => Pick<Storage, 'removeItem'> | undefined = () => localStorage,
): void {
  for (const [store, key] of [[session, SEAT_KEY], [local, SAVED_KEY]] as const) {
    try {
      store()?.removeItem(key);
    } catch {
      // Storage blocked: nothing was kept.
    }
  }
}
