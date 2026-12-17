import { initial, itinerary } from './mail';
import { start, turn } from './switchboard';

// A puzzle left open while following another clue belongs to this tab.
// Neither an abandoned path nor a corrupted switch can award a discovery.
type Page = 'signal' | 'mail';
const key = (page: Page) => 'pigeon-chess:platform:1:' + page;
const memory = new Map<Page, number[]>();
export function storePage(page: Page, numbers: number[]) {
  memory.set(page, numbers);
  try {
    sessionStorage.setItem(key(page), JSON.stringify(numbers));
  } catch {
    // Keep an in-memory copy for navigation in restricted browsers.
  }
}
export function clearPages() {
  memory.clear();
  saveReplay(null);
  try {
    sessionStorage.removeItem(key('signal'));
    sessionStorage.removeItem(key('mail'));
    sessionStorage.removeItem('pigeon-chess:platform:1:marks');
  } catch {
    // No session store.
  }
}
function read(page: Page) {
  if (memory.has(page)) return memory.get(page)!;
  try {
    const raw = sessionStorage.getItem(key(page));
    if (!raw || raw.length > 64) return [];
    const a = JSON.parse(raw);
    return Array.isArray(a) && a.every(Number.isInteger) ? (a as number[]) : [];
  } catch {
    return [];
  }
}
export function readSignal(fallback = start) {
  const board = read('signal');
  return board.length === start.length &&
    start.every((mask, i) => [mask, turn(mask), turn(turn(mask)), turn(turn(turn(mask)))].includes(board[i]))
    ? board
    : fallback;
}
export function readRoute() {
  const path = read('mail');
  if (path[0] !== initial[0] || path.length > 8) return initial;
  for (let i = 1; i < path.length; i++) {
    if (!itinerary(path.slice(0, i)).legal.includes(path[i])) return initial;
  }
  return path;
}

// Replay progress is distinct from the first successful trip. Completed
// keepsakes cannot identify which stop of a repeat journey is underway.
type Stop = 0 | 1 | 2;
let remembered: Stop | null | undefined;
const rideKey = 'pigeon-chess:platform:1:repeat';
export function saveReplay(at: Stop | null) {
  remembered = at;
  try {
    if (at === null) sessionStorage.removeItem(rideKey);
    else sessionStorage.setItem(rideKey, String(at));
  } catch {
    /* Stay playable without site storage. */
  }
}
export function replayStop(): Stop | undefined {
  if (remembered !== undefined) return remembered ?? undefined;
  try {
    const raw = sessionStorage.getItem(rideKey);
    return raw === '0' || raw === '1' || raw === '2' ? (Number(raw) as Stop) : undefined;
  } catch {
    return undefined;
  }
}
