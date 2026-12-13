import { describe, expect, it } from 'vitest';
import { devToastId, friendListUpdate, friendsGrew } from './friendAchievements';

describe('friendsGrew (#1046)', () => {
  it('reads achievements again when a friend joins the list', () => {
    expect(friendsGrew(2, 3)).toBe(true);
    expect(friendsGrew(0, 1)).toBe(true);
  });

  it('counts the first list of a session, so a friendship made while away is caught', () => {
    expect(friendsGrew(null, 3)).toBe(true);
    expect(friendsGrew(null, 0)).toBe(false);
  });

  it('does not read again when nothing was added', () => {
    expect(friendsGrew(3, 3)).toBe(false);
    expect(friendsGrew(3, 2)).toBe(false);
  });
});

describe('friendListUpdate (#1046 review)', () => {
  const ready = { connected: true, achievementsLoaded: true };

  it('waits for the sign-in sync: no read, and the first list is not used up', () => {
    const signingIn = { connected: true, achievementsLoaded: false };
    expect(friendListUpdate(signingIn, null, 3)).toEqual({ refresh: false, seen: null });
    // Once loaded, the same list still counts as the first, so a friendship made while away is caught.
    expect(friendListUpdate(ready, null, 3)).toEqual({ refresh: true, seen: 3 });
  });

  it('waits for the social connection', () => {
    expect(friendListUpdate({ connected: false, achievementsLoaded: true }, 2, 3)).toEqual({ refresh: false, seen: 2 });
  });

  it('reads again only when a friend is added', () => {
    expect(friendListUpdate(ready, 2, 3)).toEqual({ refresh: true, seen: 3 });
    expect(friendListUpdate(ready, 3, 3)).toEqual({ refresh: false, seen: 3 });
    expect(friendListUpdate(ready, 3, 2)).toEqual({ refresh: false, seen: 2 });
  });
});

describe('devToastId', () => {
  it('names an achievement popup to show, in dev builds only', () => {
    expect(devToastId('?devToast=ach_flock_together', true)).toBe('ach_flock_together');
    expect(devToastId('?devToast=ach_flock_together', false)).toBeNull();
  });

  it('ignores a missing or unknown id', () => {
    expect(devToastId('', true)).toBeNull();
    expect(devToastId('?devToast=nope', true)).toBeNull();
  });
});
