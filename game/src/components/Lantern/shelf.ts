import { districtOrder, reels } from './reel';

type RecordCard = {
  turns?: number;
  thread?: true;
  replies?: number;
};
export type Shelf = RecordCard[];
const prefix = 'pigeon-chess:matinee:1:';
const fallback = new Map<number, RecordCard>();

function card(id: number): RecordCard {
  const basic = fallback.get(id) ?? {};
  try {
    const raw = JSON.parse(localStorage.getItem(prefix + id) ?? '{}');
    const value: RecordCard = {};
    if (Number.isSafeInteger(raw?.turns) && raw.turns > 0) value.turns = raw.turns;
    if (raw?.thread === true) value.thread = true;
    if (id === 9 && Number.isInteger(raw?.replies)) value.replies = raw.replies & 7;
    return { ...value, ...basic };
  } catch {
    return basic;
  }
}

export const readShelf = (): Shelf => Array.from({ length: 10 }, (_, i) => card(i));
export const temporary = () => fallback.size > 0;

export function remember(id: number, change: RecordCard) {
  const kept = card(id);
  if (change.turns) kept.turns = Math.min(change.turns, kept.turns ?? Infinity);
  if (change.thread) kept.thread = true;
  if (change.replies && id === 9) kept.replies = (kept.replies ?? 0) | change.replies;
  try {
    localStorage.setItem(prefix + id, JSON.stringify(kept));
    fallback.delete(id);
  } catch {
    fallback.set(id, kept);
  }
  return readShelf();
}

// The cinema only reads the letters. Avoid loading the simulation into a
// park visit, and never repair or migrate campaign saves from here.
export function post() {
  try {
    const raw = JSON.parse(localStorage.getItem('pigeon-chess:roost:1') ?? '{}');
    const lit = raw?.meta?.letters;
    return Array.isArray(lit) ? districtOrder.filter((id) => lit.includes(id)) : [];
  } catch {
    return [];
  }
}

export function screenings(shelf: Shelf, lit: number[]) {
  const shown = districtOrder.filter((id) => shelf[id].turns).length;
  const knots = districtOrder.filter((id) => shelf[id].thread).length;
  const open = (id: number) => !!shelf[id].turns || id === 8 || (id === 9 ? shown >= 3 : lit.includes(id));
  const next = reels.find((id) => open(id) && !shelf[id].turns);
  return { shown, knots, open, next };
}
