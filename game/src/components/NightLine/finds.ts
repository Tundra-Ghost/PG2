// Personal keepsakes. A single stamp never rewrites another tab's progress.
// No pictures, player details, campaign data or visit history are stored here.
import { useSyncExternalStore } from 'react';
import { registerLocalReset } from '../../accountReset';

const editions = [
  'ticket',
  'silver',
  'ember',
  'gilt',
  'signal',
  'mail',
  'fare',
  'crossing',
  'guard',
  'conductor',
  'east',
  'west',
  'encore',
  'nightline',
  'cabinet',
] as const;
export type Find = (typeof editions)[number];
const prefix = 'pigeon-chess:found:1:';
const listeners = new Set<() => void>();
let cached: ReadonlySet<Find> | undefined;
const temporary = new Set<Find>();

function read() {
  if (cached) return cached;
  const all = new Set(temporary);
  try {
    for (const id of editions) if (localStorage.getItem(prefix + id) === '1') all.add(id);
  } catch {
    // Storage can be blocked in a private window.
  }
  cached = all;
  return cached;
}
function refresh() {
  cached = undefined;
  listeners.forEach((fn) => fn());
}
export function discover(id: Find) {
  if (read().has(id)) return false;
  try {
    localStorage.setItem(prefix + id, '1');
  } catch {
    temporary.add(id);
  }
  refresh();
  return true;
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const useFinds = () => useSyncExternalStore(subscribe, read, read);
export const isTemporary = () => temporary.size > 0;

export function listenForFinds() {
  const encore = () => discover('encore');
  const cabinet = () => discover('cabinet');
  const theatre = () => discover('nightline');
  function sync(e: StorageEvent) {
    if (!e.key || e.key.includes(prefix)) refresh();
  }
  window.addEventListener('pigeon:cabinet', cabinet);
  window.addEventListener('pigeon:encore', encore);
  window.addEventListener('pigeon:nightline', theatre);
  window.addEventListener('storage', sync);
  registerLocalReset('lost property', (store) => {
    for (const id of editions) store.removeItem(prefix + id);
    for (const mark of ['mirror', 'sand', 'thread', 'cup', 'post', 'die'])
      store.removeItem(prefix + 'shop-' + mark);
    temporary.clear();
    refresh();
  });
  return () => {
    window.removeEventListener('pigeon:cabinet', cabinet);
    window.removeEventListener('pigeon:encore', encore);
    window.removeEventListener('pigeon:nightline', theatre);
    window.removeEventListener('storage', sync);
  };
}
