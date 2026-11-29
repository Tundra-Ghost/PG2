import { useEffect, useState } from 'react';
import { fetchAvatar } from './account';

/** A signed-in player's avatar, fetched once per name. Guests have none. */
export function useAvatar(username: string | null): string | null {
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
  return avatar && avatar.for === username ? avatar.src : null;
}
