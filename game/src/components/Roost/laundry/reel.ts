import { play, type Tide, type Move, type Passage } from './channel';

// Only cleared shifts are permanent. Rehearsals, mistakes and undos
// live here and have no route back to the campaign state or the wallet.
export type Reel = {
  first: Tide;
  record: Passage[];
  shown: number;
};
export const rewind = (first: Tide): Reel => ({ first, record: [], shown: 0 });
export const present = (r: Reel) => (r.shown ? r.record[r.shown - 1].next : r.first);
export function seek(r: Reel, step: number) {
  return Number.isInteger(step) && step >= 0 && step <= r.record.length ? { ...r, shown: step } : r;
}
export function playMove(r: Reel, step: Move) {
  const passage = play(present(r), step);
  if (!passage) return r;
  const record = [...r.record.slice(0, r.shown), passage];
  // An upstream return can keep the same coat in circulation indefinitely.
  // Keep 120 turns of undo. Restart always opens the original shift.
  if (record.length > 120) {
    return { first: record[0].next, record: record.slice(1), shown: 120 };
  }
  return { ...r, record, shown: r.shown + 1 };
}
