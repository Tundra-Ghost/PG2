/** The playtest shares an origin with the stable app. Give each storage API
 * a filtered view before importing any game modules (some read at startup).
 * This prevents inadvertent cross-save writes, not a security boundary. */
export const previewPrefix = 'winter-preview/';
export function previewStore(source: Storage): Storage {
  const names = () => {
    const keys: string[] = [];
    for (let i = 0; i < source.length; i++) {
      const key = source.key(i);
      if (key?.startsWith(previewPrefix)) keys.push(key.slice(previewPrefix.length));
    }
    return keys;
  };
  return {
    get length() {
      return names().length;
    },
    key: (i) => names()[i] ?? null,
    getItem: (key) => source.getItem(previewPrefix + key),
    setItem: (key, value) => source.setItem(previewPrefix + key, value),
    removeItem: (key) => source.removeItem(previewPrefix + key),
    clear: () => names().forEach((key) => source.removeItem(previewPrefix + key)),
  };
}

if (import.meta.env.VITE_ROOST_BETA === '1' && typeof window !== 'undefined') {
  for (const id of ['localStorage', 'sessionStorage'] as const) {
    let source: Storage;
    try {
      source = window[id];
    } catch {
      continue;
    } // Storage already blocked.
    Object.defineProperty(window, id, { value: previewStore(source), configurable: true });
  }
  document.documentElement.dataset.edition = 'beta';
}
