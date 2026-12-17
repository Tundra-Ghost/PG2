import { useSyncExternalStore } from 'react';
import { registerLocalReset } from '../../accountReset';
import { type Curio, lots } from './stock';

export const prefix = 'pigeon-chess:found:1:shop-';
const unsaved = new Set<Curio>();
const listeners = new Set<() => void>();
const none = new Set<Curio>();
let current: ReadonlySet<Curio> | undefined;

function refresh() {
  current = undefined;
  listeners.forEach((update) => update());
}
function snapshot(): ReadonlySet<Curio> {
  if (current) return current;
  const found = new Set(unsaved);
  try {
    for (const key of lots) if (localStorage.getItem(prefix + key) === '1') found.add(key);
  } catch {
    /* Temporary storage only. */
  }
  current = found;
  return current;
}
function crossTab(e: StorageEvent) {
  if (!e.key || e.key.includes(prefix)) refresh();
}
function subscribe(update: () => void) {
  if (!listeners.size) {
    // Other tabs may have found something while no receipt was mounted.
    if (typeof window !== 'undefined') window.addEventListener('storage', crossTab);
    current = undefined;
  }
  listeners.add(update);
  return () => {
    listeners.delete(update);
    if (!listeners.size && typeof window !== 'undefined') window.removeEventListener('storage', crossTab);
  };
}
export function useCabinet() {
  return useSyncExternalStore(subscribe, snapshot, () => none);
}
export function sessionOnly() {
  return unsaved.size > 0;
}
export function redeem(id: Curio) {
  if (snapshot().has(id)) return;
  try {
    localStorage.setItem(prefix + id, '1');
  } catch {
    unsaved.add(id);
  }
  refresh();
}
registerLocalReset('pawn shop', () => {
  unsaved.clear();
  // The startup reset removes the six persisted keys, even before this page loads.
  refresh();
});
