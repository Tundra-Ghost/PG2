/**
 * Keyboard logic for the Park picker, kept pure so it can be tested without a DOM.
 * Indexes point into the option list; disabled options are skipped by every move.
 */
export interface PickerItem {
  label: string;
  disabled?: boolean;
}

/** The next enabled index from `from`, moving by `dir`. Stays put at the ends. */
export function stepIndex(items: readonly PickerItem[], from: number, dir: 1 | -1): number {
  for (let i = from + dir; i >= 0 && i < items.length; i += dir) {
    if (!items[i].disabled) return i;
  }
  return from;
}

export function firstEnabled(items: readonly PickerItem[]): number {
  return items.findIndex(item => !item.disabled);
}

export function lastEnabled(items: readonly PickerItem[]): number {
  for (let i = items.length - 1; i >= 0; i--) if (!items[i].disabled) return i;
  return -1;
}

/**
 * Type-ahead: the first enabled option after `from` whose label starts with `query`, wrapping
 * round. Typing the same letter again cycles through the options that start with it.
 */
export function typeAhead(items: readonly PickerItem[], query: string, from: number): number {
  const q = query.toLowerCase();
  if (!q) return from;
  const repeat = q.length > 1 && [...q].every(ch => ch === q[0]);
  const needle = repeat ? q[0] : q;
  // A fresh multi-letter query may still match the current option; one letter moves on.
  const start = needle.length > 1 ? 0 : 1;
  for (let n = start; n <= items.length; n++) {
    const i = (from + n + items.length) % items.length;
    if (i < 0 || !items[i] || items[i].disabled) continue;
    if (items[i].label.toLowerCase().startsWith(needle)) return i;
  }
  return from;
}

export type PickerAction =
  | { type: 'move'; index: number }
  | { type: 'select'; index: number }
  | { type: 'close' }
  | { type: 'type'; char: string }
  | { type: 'none' };

/** What a key press in the open list does. */
export function listKey(items: readonly PickerItem[], active: number, key: string): PickerAction {
  switch (key) {
    case 'ArrowDown': return { type: 'move', index: active < 0 ? firstEnabled(items) : stepIndex(items, active, 1) };
    case 'ArrowUp': return { type: 'move', index: active < 0 ? lastEnabled(items) : stepIndex(items, active, -1) };
    case 'Home': return { type: 'move', index: firstEnabled(items) };
    case 'End': return { type: 'move', index: lastEnabled(items) };
    case 'PageDown': {
      let i = active;
      for (let n = 0; n < 8; n++) i = stepIndex(items, i, 1);
      return { type: 'move', index: i };
    }
    case 'PageUp': {
      let i = active;
      for (let n = 0; n < 8; n++) i = stepIndex(items, i, -1);
      return { type: 'move', index: i };
    }
    case 'Enter':
    case ' ':
      return active >= 0 && !items[active]?.disabled ? { type: 'select', index: active } : { type: 'none' };
    case 'Escape':
    case 'Tab':
      return { type: 'close' };
    default:
      return key.length === 1 && key !== ' ' ? { type: 'type', char: key } : { type: 'none' };
  }
}
