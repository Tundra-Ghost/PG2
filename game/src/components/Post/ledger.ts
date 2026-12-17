import { useSyncExternalStore } from 'react';
import { registerLocalReset } from '../../accountReset';
import { stories, type Story } from './reporter';

// No replay content, move numbers, identities or timestamps. Every clipping
// owns one key, so simultaneous guest tabs never overwrite each other's finds.
const prefix = 'pigeon-chess:post:1:';
const temporary = new Set<Story>();
const listeners = new Set<() => void>();
const blank: Story[] = [];
let cached: readonly Story[] | undefined;

function invalidate() {
  cached = undefined;
  listeners.forEach((fn) => fn());
}
export function files(): readonly Story[] {
  if (cached) return cached;
  const found = new Set(temporary);
  try {
    for (const id of stories) if (localStorage.getItem(prefix + id) === '1') found.add(id);
  } catch {
    /* The press also works with persistence blocked. */
  }
  cached = stories.filter((id) => found.has(id));
  return cached;
}
export function file(reports: readonly Story[]) {
  if (!reports.length) return;
  const old = files();
  let changed = false;
  for (const id of reports) {
    if (old.includes(id)) continue;
    changed = true;
    try {
      localStorage.setItem(prefix + id, '1');
    } catch {
      temporary.add(id);
    }
  }
  if (changed) invalidate();
}
export const sessionOnly = () => temporary.size > 0;
function sync(event: StorageEvent) {
  if (!event.key || event.key.includes(prefix)) invalidate();
}
function subscribe(fn: () => void) {
  if (!listeners.size) {
    cached = undefined;
    window.addEventListener('storage', sync);
  }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) window.removeEventListener('storage', sync);
  };
}
registerLocalReset('newspaper', () => {
  // The shared startup reset clears keys even before this lazy module loads.
  temporary.clear();
  invalidate();
});
export function useClippings() {
  return useSyncExternalStore(subscribe, files, () => blank);
}
