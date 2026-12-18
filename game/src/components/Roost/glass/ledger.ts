// Progress here belongs to this device, never a campaign slot. It may be
// earned before starting a run, and falls back to the tab in private mode.
const key = 'pg2-glass-aria';
export const keys = ['material', 'chain', 'subway'];
const unlocked = (1 << keys.length) - 1;
const limit = (1 << (keys.length + 6)) - 1;
let memory = 0;

export function clearLedger(store: Pick<Storage, 'removeItem'>) {
  memory = 0;
  store.removeItem(key);
}

export function trail() {
  try {
    const value = Number(localStorage.getItem(key));
    if (Number.isSafeInteger(value) && value >= 0 && value <= limit) memory |= value;
  } catch {
    // Storage can be unavailable even if the campaign is playable.
  }
  return memory;
}

export function chords(value: number) {
  return (value & unlocked) === unlocked;
}

export function windows(value: number) {
  if (!chords(value)) return 0;
  let lit = 0;
  while (lit < 6 && value & (1 << (keys.length + lit))) lit++;
  return lit;
}

function add(bit: number) {
  memory = trail() | (1 << bit);
  try {
    localStorage.setItem(key, String(memory));
  } catch {
    // Keep the unlock in memory.
  }
  return memory;
}

export function learn(key: string) {
  const i = keys.indexOf(key);
  return i < 0 ? trail() : add(i);
}

export function mend(index: number) {
  const before = trail();
  if (!chords(before) || windows(before) !== index || index >= 6) return before;
  return add(index + keys.length);
}
