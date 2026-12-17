export const beats = 4;
export const size = 6;
export function square(name: string) {
  return name.charCodeAt(0) - 97 + (size - Number(name[1])) * size;
}
export const nameOf = (at: number) => String.fromCharCode(97 + (at % size)) + (size - Math.floor(at / size));
export type Kind = 'rook' | 'bishop' | 'knight';
export type Part = {
  kind: Kind;
  start: number;
  pins: number[];
  bell: number;
  // An earlier voice in the music box pulls this latch. Its route,
  // not the wall clock, determines when this pin becomes reachable.
  latch?: { at: number; key: number };
};
export type Study = { title: string; walls: number[]; parts: Part[] };
export function part(kind: Kind, start: string, pins: string, bell: string, key?: string): Part {
  const notes = pins.split(' ').map(square);
  return {
    kind,
    start: square(start),
    pins: notes,
    bell: square(bell),
    ...(key ? { latch: { at: notes[0], key: square(key) } } : {}),
  };
}
export function opens(p: Part, echo: number[]) {
  if (!p.latch) return 0;
  const i = echo.indexOf(p.latch.key);
  return i < 0 ? Infinity : i + 1;
}
const lines = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const diagonals = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];
const jumps = diagonals.flatMap(([x, y]) => [
  [x * 2, y],
  [x, y * 2],
]);

export function legal(walls: number[], p: Part, lift: number, played: number[]) {
  const n = played.length;
  if (n >= beats) return [];
  const at = n === 0 ? p.start : played[n - 1];
  const directions = p.kind === 'knight' ? jumps : p.kind === 'rook' ? lines : diagonals;
  const options: number[] = [];
  const gate = n + 1 < lift ? p.latch?.at : undefined;
  for (const [dx, dy] of directions) {
    let x = at % size,
      y = Math.floor(at / size);
    do {
      x += dx;
      y += dy;
      if (x < 0 || y < 0 || x >= size || y >= size) break;
      const to = x + y * size;
      if (walls.includes(to) || to === gate) break;
      // Keys switch only once, on landing. Sliding over a key or the bell
      // does nothing. Echoes are recordings and never block another voice.
      if (to !== p.bell || n === beats - 1) options.push(to);
    } while (p.kind !== 'knight');
  }
  return options;
}
export function playedAll(p: Part, path: number[]) {
  return path.length === beats && path[beats - 1] === p.bell && p.pins.every((pin) => path.includes(pin));
}
export function routes(walls: number[], p: Part, lift: number, prefix: number[] = [], limit = Infinity) {
  const wins: number[][] = [];
  function visit(path: number[]) {
    if (path.length === beats) {
      if (playedAll(p, path)) wins.push(path);
      return;
    }
    const left = p.pins.filter((pin) => !path.includes(pin)).length;
    if (left >= beats - path.length) return;
    for (const at of legal(walls, p, lift, path)) {
      if (path.length === beats - 1 && at !== p.bell) continue;
      visit([...path, at]);
      if (wins.length >= limit) break;
    }
  }
  visit(prefix);
  return wins;
}
