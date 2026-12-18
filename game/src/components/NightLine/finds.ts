// Personal keepsakes. A single stamp never rewrites another tab's progress.
// No pictures, player details, campaign data or visit history are stored here.
import { clearLedger } from '../Roost/glass/ledger';
import { clearPages } from './waybill';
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
  'extra',
  'aerial',
  'window',
  'belfry',
  'bell',
  'mural',
  'matinee',
  'mask',
  'aria',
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
  const extra = () => discover('extra');
  const cabinet = () => discover('cabinet');
  const glass = () => discover('window');
  const theatre = () => discover('nightline');
  function sync(e: StorageEvent) {
    if (!e.key || e.key.includes(prefix)) refresh();
  }
  window.addEventListener('pigeon:cabinet', cabinet);
  window.addEventListener('pigeon:extra', extra);
  window.addEventListener('pigeon:encore', encore);
  window.addEventListener('pigeon:window', glass);
  window.addEventListener('pigeon:nightline', theatre);
  window.addEventListener('storage', sync);
  registerLocalReset('lost property', (store) => {
    for (let n = 0; n < 10; n++) store.removeItem('pigeon-chess:matinee:1:' + n);
    for (const id of editions) store.removeItem(prefix + id);
    for (const mark of ['mirror', 'sand', 'thread', 'cup', 'post', 'die'])
      store.removeItem(prefix + 'shop-' + mark);
    for (let i = store.length - 1; i >= 0; i--) {
      const k = store.key(i);
      if (
        k?.startsWith('pigeon-chess:post:1:') ||
        k?.startsWith('pigeon-chess:radio:1:') ||
        k?.startsWith('pigeon-chess:arcana:1:')
      ) store.removeItem(k);
    }
    // These games load on demand. Reset must also work before the player reopens them.
    store.removeItem('pigeon-chess:rooftop-radio:1');
    store.removeItem('pigeon-chess:aurora:off');
    store.removeItem('pigeon-chess:belfry:1');
    clearLedger(store);
    clearPages();
    temporary.clear();
    refresh();
  });
  return () => {
    window.removeEventListener('pigeon:cabinet', cabinet);
    window.removeEventListener('pigeon:extra', extra);
    window.removeEventListener('pigeon:encore', encore);
    window.removeEventListener('pigeon:window', glass);
    window.removeEventListener('pigeon:nightline', theatre);
    window.removeEventListener('storage', sync);
  };
}
