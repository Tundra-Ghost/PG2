/**
 * The 2v1 seat this browser holds, so leaving the tab does not lose the game (#815).
 *
 * The tab's own copy (sessionStorage) wins, so two tabs in one browser can still play
 * as Friend A and Friend B. A copy in localStorage brings you back from a new tab or
 * after the browser closed, unless this tab was opened from a friend's 2v1 link: then
 * it joins that room as its own friend.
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

/** The seat to take back on connecting. `openingLink`: this tab opened a 2v1 room link. */
export function readTeamSeat(openingLink: boolean, session: () => Store | undefined = sessionStore, local: () => Store | undefined = localStore): SavedTeamSeat | null {
  const own = read(session);
  if (own) return { ...own, shared: false };
  if (openingLink) return null;
  const kept = read(local);
  return kept ? { ...kept, shared: true } : null;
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

/** A failed take-back clears the shared copy only if it still names that room (another tab may hold a newer one). */
export function forgetTeamSeat(roomId: string, session: () => Store | undefined = sessionStore, local: () => Store | undefined = localStore): void {
  for (const store of [session, local]) {
    try {
      const s = store();
      if (s && parse(s.getItem(TEAM_SEAT_KEY))?.roomId === roomId) s.removeItem(TEAM_SEAT_KEY);
    } catch {
      // Storage blocked: nothing to clear.
    }
  }
}
