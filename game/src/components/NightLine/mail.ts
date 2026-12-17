// Pieces bear the undelivered letters. Capture changes your movement.
// A dark square is empty after a capture, so sliding rays can open up.
type Shape = 'king' | 'knight' | 'bishop' | 'rook' | 'queen';
interface Stamp {
  kind: Shape;
  letter: string;
}
export const stamps: Partial<Record<number, Stamp>> = {
  0: { kind: 'bishop', letter: 'E' },
  3: { kind: 'king', letter: 'N' },
  5: { kind: 'rook', letter: 'T' },
  11: { kind: 'bishop', letter: 'R' },
  12: { kind: 'queen', letter: 'H' },
  18: { kind: 'rook', letter: 'E' },
  19: { kind: 'knight', letter: 'T' },
  20: { kind: 'knight', letter: 'I' },
  22: { kind: 'knight', letter: '' },
};
export const initial = [22];
export const address = (i: number) => 'abcde'[i % 5] + (5 - Math.floor(i / 5));

export function itinerary(path: number[]) {
  const from = path[path.length - 1];
  const kind = stamps[from]!.kind;
  const remaining = Object.keys(stamps)
    .map(Number)
    .filter((i) => !path.includes(i));
  const legal = remaining.filter((to) => {
    const x = (to % 5) - (from % 5),
      y = Math.floor(to / 5) - Math.floor(from / 5);
    if (kind === 'knight') return Math.abs(x * y) === 2;
    if (kind === 'king') return Math.max(Math.abs(x), Math.abs(y)) === 1;
    if (x * y === 0 ? kind === 'bishop' : kind === 'rook' || Math.abs(x) !== Math.abs(y)) return false;
    const step = Math.sign(x) + 5 * Math.sign(y);
    for (let tile = from + step; tile !== to; tile += step) if (remaining.includes(tile)) return false;
    return true;
  });
  const text = path.map((tile) => stamps[tile]!.letter).join('');
  return { from, kind, remaining, legal, text, done: !remaining.length };
}
export function hint(path: number[]): number | undefined {
  for (const to of itinerary(path).legal) {
    const next = [...path, to];
    if (itinerary(next).done || hint(next) !== undefined) return to;
  }
}
// A second side to the ticket. The dealer has seats I through V.
export function punchFare(seats: number[]) {
  const sum = seats.reduce((n, x) => n + x, 0);
  const ordered = seats.every((n, i) => Number.isInteger(n) && n >= 1 && n <= 5 && (!i || n > seats[i - 1]));
  return { sum, ordered, paid: ordered && seats.length === 4 && sum === 13 };
}
