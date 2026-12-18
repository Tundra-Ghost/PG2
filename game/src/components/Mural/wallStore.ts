import { useSyncExternalStore } from 'react';
import { registerLocalReset } from '../../accountReset';
import { prints, type Print, type Wall, type Neck, ready } from './prints';

const key = 'pigeon-chess:mural:1:';
const all = [...prints, 'duck'] as const;
const spare = new Map<string, string>();
const hooks = new Set<() => void>();
let cached: Wall | null = null;

export function readWall(): Wall {
  if (cached) return cached;
  let blocked = false;
  const read = (id: string) => {
    if (spare.has(id)) return spare.get(id);
    try {
      return localStorage.getItem(key + id);
    } catch {
      blocked = true;
      return null;
    }
  };
  const ink = new Set(prints.filter((id) => read(id) === '1'));
  const ending = read('duck');
  const duck = (ending === 'long' || ending === 'short') && ready(ink) ? ending : null;
  cached = { ink, duck, temporary: blocked || !!spare.size };
  return cached;
}

function changed() {
  cached = null;
  hooks.forEach((fn) => fn());
}

function write(id: Print | 'duck', value: string) {
  try {
    localStorage.setItem(key + id, value);
    spare.delete(id);
  } catch {
    spare.set(id, value);
  }
  changed();
}
export function paint(id: Print) {
  if (!readWall().ink.has(id)) write(id, '1');
}
export function sign(choice: Neck) {
  if (ready(readWall().ink)) write('duck', choice);
}

function sync(e: StorageEvent) {
  if (!e.key || all.some((id) => key + id === e.key)) changed();
}
function subscribe(fn: () => void) {
  if (!hooks.size) {
    window.addEventListener('storage', sync);
    // An unmounted screen may have missed a mark from another tab.
    cached = null;
  }
  hooks.add(fn);
  return () => {
    hooks.delete(fn);
    if (!hooks.size) window.removeEventListener('storage', sync);
  };
}
export const useWall = () => useSyncExternalStore(subscribe, readWall, readWall);

registerLocalReset('mural', (store) => {
  spare.clear();
  for (const id of all) store.removeItem(key + id);
  changed();
});
