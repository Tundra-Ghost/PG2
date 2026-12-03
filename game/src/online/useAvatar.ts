import { useEffect, useState } from 'react';
import { fetchAvatar } from './account';

/** A signed-in player's avatar, fetched once per name. Guests have none. */
export function useAvatar(username: string | null): string | null {
  return useAvatarState(username).src;
}

/** The avatar and whether the fetch has finished, so a fallback does not flash first. */
export function useAvatarState(username: string | null): { src: string | null; loaded: boolean } {
  const [avatar, setAvatar] = useState<{ for: string; src: string | null } | null>(null);
  useEffect(() => {
    if (!username) return;
    let live = true;
    void fetchAvatar(username).then(src => {
      if (live) setAvatar({ for: username, src });
    });
    return () => {
      live = false;
    };
  }, [username]);
  if (!username) return { src: null, loaded: true };
  return avatar && avatar.for === username ? { src: avatar.src, loaded: true } : { src: null, loaded: false };
}
