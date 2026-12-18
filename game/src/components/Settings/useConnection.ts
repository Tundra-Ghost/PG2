import { useSyncExternalStore } from 'react';

function watch(change: () => void) {
  window.addEventListener('online', change);
  window.addEventListener('offline', change);
  return () => {
    window.removeEventListener('online', change);
    window.removeEventListener('offline', change);
  };
}

/** Only an explicit offline signal blocks a request. Connection doesn't
 * guarantee that the game server can be reached. */
export function useConnection() {
  return useSyncExternalStore(
    watch,
    () => navigator.onLine !== false,
    () => true,
  );
}
