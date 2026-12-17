// N E S W in clockwise order. Every engraving has two or three exits.
// Trace only live reciprocal connections starting at the western power lead.
export const tracks = [6, 11, 12, 9, 6, 9, 10, 11, 10];
export const start = [12, 7, 9, 12, 3, 12, 5, 7, 10];
export const ports = [
  { tile: 3, side: 3, name: 'Works' },
  { tile: 6, side: 3, name: 'Silver' },
  { tile: 8, side: 1, name: 'Ember' },
  { tile: 1, side: 0, name: 'Gilt' },
];
export const directions = ['north', 'east', 'south', 'west'];
export function turn(mask: number) {
  return ((mask << 1) & 15) | (mask >> 3);
}
export function lead(mask: number) {
  return directions.filter((_, i) => mask & (1 << i));
}
export function trace(board: number[]) {
  const live = new Set<number>();
  if (board[3] & 8) live.add(3);
  for (const i of live) {
    const neighbors = [i - 3, i % 3 === 2 ? -1 : i + 1, i + 3, i % 3 === 0 ? -1 : i - 1];
    for (const [j, k] of neighbors.entries()) {
      if (board[i] & (1 << j) && board[k] & (1 << ((j + 2) % 4))) live.add(k);
    }
  }
  const signals = ports.map(({ tile, side }) => live.has(tile) && !!(board[tile] & (1 << side)));
  return { live, signals, solved: signals.every(Boolean) };
}
