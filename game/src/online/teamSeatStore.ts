/**
 * The 2v1 seat this browser holds, so leaving the tab does not lose the game (#815).
 *
 * The tab's own copy (sessionStorage) wins, so two tabs in one browser can still play
 * as Friend A and Friend B. A copy in localStorage brings you back from a new tab or
 * after the browser closed, unless this tab opened a link to another 2v1 room: then
 * it joins that room. The shared copy is only for a game still running: it is dropped
 * once the game ends, and on signing in or out, so it never passes to another player.
 */
export const TEAM_SEAT_KEY = 'pigeon-chess-team-seat';

export interface StoredTeamSeat {
  roomId: string;
  token: string;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SavedTeamSeat extends StoredTeamSeat {
  /** Taken from another tab's copy, not this tab's own. */
  shared: boolean;
}

function parse(raw: string | null): StoredTeamSeat | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<StoredTeamSeat> | null;
    return value && typeof value.roomId === 'string' && typeof value.token === 'string' ? { roomId: value.roomId, token: value.token } : null;
  } catch {
    return null;
  }
}

function read(store: () => Store | undefined): StoredTeamSeat | null {
  try {
    return parse(store()?.getItem(TEAM_SEAT_KEY) ?? null);
  } catch {
    return null;
  }
}

const sessionStore = () => (typeof sessionStorage === 'undefined' ? undefined : sessionStorage);
const localStore = () => (typeof localStorage === 'undefined' ? undefined : localStorage);

/** The seat to take back on connecting. `linkRoom`: the 2v1 room this tab was opened to join, if any. */
export function readTeamSeat(linkRoom: string | null, session: () => Store | undefined = sessionStore, local: () => Store | undefined = localStore): SavedTeamSeat | null {
  const own = read(session);
  if (own) return { ...own, shared: false };
  const kept = read(local);
  if (!kept) return null;
  // A link to your own room brings your seat back; a link to another room joins that one.
  if (linkRoom && kept.roomId !== linkRoom.trim().toUpperCase()) return null;
  return { ...kept, shared: true };
}

/** Saves the seat in both places, or forgets it in both (left, or the room is gone). */
export function writeTeamSeat(seat: StoredTeamSeat | null, session: () => Store | undefined = sessionStore, local: () => Store | undefined = localStore): void {
  for (const store of [session, local]) {
    try {
      const s = store();
      if (!s) continue;
      if (seat) s.setItem(TEAM_SEAT_KEY, JSON.stringify(seat));
      else s.removeItem(TEAM_SEAT_KEY);
    } catch {
      // Storage blocked: the seat just won't survive a reload.
    }
  }
}

/**
 * Forgets the seat in this room (left it, or the room is gone). Each copy is cleared only if it
 * still names that room, so another tab's newer game is kept.
 */
export function forgetTeamSeat(roomId: string, session: () => Store | undefined = sessionStore, local: () => Store | undefined = localStore): void {
  forgetIn([session, local], roomId);
}

/** The game in this room ended: new tabs no longer bring it back. This tab keeps it, so a reload still shows the result. */
export function forgetSharedTeamSeat(roomId: string, local: () => Store | undefined = localStore): void {
  forgetIn([local], roomId);
}

/** Signing in or out: a seat in this browser must not pass to the next account or guest. */
export function clearTeamSeats(session: () => Store | undefined = sessionStore, local: () => Store | undefined = localStore): void {
  writeTeamSeat(null, session, local);
}

function forgetIn(stores: (() => Store | undefined)[], roomId: string): void {
  for (const store of stores) {
    try {
      const s = store();
      if (s && parse(s.getItem(TEAM_SEAT_KEY))?.roomId === roomId) s.removeItem(TEAM_SEAT_KEY);
    } catch {
      // Storage blocked: nothing to clear.
    }
  }
}
