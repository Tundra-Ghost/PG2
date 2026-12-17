import { registerLocalReset } from '../../accountReset';
import { fresh, restore, type Score } from './score';

const key = 'pigeon-chess:belfry:1';
let memory: Score | undefined;

registerLocalReset('music box', (store) => {
  memory = undefined;
  store.removeItem(key);
});

// If another tab takes over, preserve that newer recording on disk and let
// this one continue as a rehearsal. Manual replay starts at the first shot.
export function load() {
  let prior: string | null = null;
  let saved = !memory;
  try {
    prior = localStorage.getItem(key);
  } catch {
    saved = false;
  }
  const recording = memory ?? (prior ? restore(prior) : undefined);
  const damaged = !!prior && !recording;
  let competing = false;
  return {
    initial: recording ?? fresh(),
    message: damaged
      ? 'This recording could not be read. Starting a new take.'
      : saved
        ? ''
        : 'Storage blocked · keep this tab open.',
    save(next: Score) {
      if (!competing) {
        try {
          if (localStorage.getItem(key) !== prior) competing = true;
          else {
            const bytes = JSON.stringify(next);
            localStorage.setItem(key, bytes);
            memory = undefined;
            prior = bytes;
            return '';
          }
        } catch {
          memory = next;
          return 'Storage blocked · keep this tab open.';
        }
      }
      return 'Recording changed in another tab. This take won’t replace it.';
    },
  };
}
