import { ACHIEVEMENTS } from './profile';

/**
 * #1046: Flock Together (3 friends) is judged by the server from the friend count, but nothing
 * asked it to look when a friendship was made, so the unlock only arrived with a later quiet
 * sync and never showed its popup. The app now re-reads achievements when the friend list grows,
 * and that read announces anything new, on whatever screen the player is on.
 *
 * True when the friend count went up since the last list. `prev` is null before the first list
 * of this session: that first list counts too, so a friendship made while away is caught.
 */
export function friendsGrew(prev: number | null, next: number): boolean {
  return next > (prev ?? 0);
}

/**
 * One friend list arriving: whether to read achievements again, and the count to remember.
 * Nothing counts until the social socket is up and the account's achievements have loaded:
 * a read during sign-in would race the quiet sign-in sync, announcing every achievement
 * the account already has on a fresh device, or merging the previous account's copy into
 * this one. Until then the remembered count stays unset, so the first list after loading
 * still catches a friendship made while away.
 */
export function friendListUpdate(
  ready: { connected: boolean; achievementsLoaded: boolean },
  seen: number | null,
  count: number,
): { refresh: boolean; seen: number | null } {
  if (!ready.connected || !ready.achievementsLoaded) return { refresh: false, seen };
  return { refresh: friendsGrew(seen, count), seen: count };
}

/**
 * Dev builds only: `?devToast=<achievement id>` shows that achievement's popup on whatever screen
 * opens, so the park-style popup can be checked by eye (e.g. `/stats?devToast=ach_flock_together`).
 * Null in production, without the parameter, or for an id that is not an achievement.
 */
export function devToastId(search: string, dev: boolean): string | null {
  if (!dev) return null;
  const id = new URLSearchParams(search).get('devToast');
  return id && ACHIEVEMENTS.some(def => def.id === id) ? id : null;
}
