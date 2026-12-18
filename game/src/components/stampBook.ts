import { registerLocalReset } from '../accountReset';

export type StampStore = () => Pick<Storage, 'getItem' | 'setItem'>;

// Achievements shared by simultaneous games are independent monotone bits.
// Never rebroadcast a previously read set over another tab's changes.
export function stampBook<Label extends string>(
  prefix: string,
  labels: readonly Label[],
  access: StampStore,
) {
  let cached: ReadonlySet<Label> | undefined;
  const temporary = new Set<Label>();
  const listeners = new Set<() => void>();
  function refresh() {
    cached = undefined;
    for (const fn of listeners) fn();
  }
  function read() {
    if (!cached) {
      const set = new Set(temporary);
      try {
        for (const k of labels) if (access().getItem(prefix + k) === '1') set.add(k);
      } catch {
        /* The stamps are still available for this session. */
      }
      cached = set;
    }
    return cached;
  }
  function add(...marks: Label[]) {
    const fresh = [...new Set(marks)].filter((k) => !read().has(k));
    for (const mark of fresh) {
      try {
        access().setItem(prefix + mark, '1');
      } catch {
        temporary.add(mark);
      }
    }
    if (fresh.length) refresh();
  }
  return {
    read,
    add,
    refresh,
    temporary: () => !!temporary.size,
    reset() {
      temporary.clear();
      refresh();
    },
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}

export function localStamps<Label extends string>(name: string, prefix: string, labels: readonly Label[]) {
  const ledger = stampBook(prefix, labels, () => localStorage);
  registerLocalReset(name, (store) => {
    for (const label of labels) store.removeItem(prefix + label);
    ledger.reset();
  });
  if (typeof window !== 'undefined') {
    const changed = (e: StorageEvent) => {
      if (!e.key || e.key.includes(prefix)) ledger.refresh();
    };
    window.addEventListener('storage', changed);
    if (import.meta.hot) import.meta.hot.dispose(() => window.removeEventListener('storage', changed));
  }
  return ledger;
}
