// The three collars turn by eighths. Signed pin numbers, e.g. −2, mean
// the Scene also pulls the Cast backwards. The crank is always reversible.
export type Plate = 0 | 1 | 2;
export type Wheels = [number, number, number];
export const wheels = [0, 1, 2] as const;
export const names = ['Scene', 'Cast', 'Prop'];
export type Twist = { wheel: Plate; by: 1 | -1 };
export const zero: Wheels = [0, 0, 0];
export const upright = (p: number) => p % 8 === 0;
export const aligned = (w: Wheels) => w.every(upright);
export const notch = (n: number) => ((n % 8) + 8) % 8;

export const gearing: Wheels[] = [
  [2, 0, 0],
  [0, -1, 0],
  [-2, 3, 0],
  [3, 0, -2],
  [0, 1, 2],
  [3, -1, 0],
  [0, -3, 0],
  [2, 0, 2],
  [0, 0, 0],
  [2, 3, 1],
];
export function turn(id: number, state: Wheels, { wheel, by }: Twist): Wheels {
  const next: Wheels = [...state];
  next[wheel] += by;
  const pin = gearing[id][wheel];
  if (pin) next[Math.abs(pin) - 1] += by * Math.sign(pin);
  return next;
}
export function carry(id: number, wheel: Plate) {
  const pin = gearing[id][wheel];
  return pin ? (pin < 0 ? 'Reverses ' : 'Turns ') + names[Math.abs(pin) - 1] : 'Solo';
}
const code = ([a, b, c]: Wheels) => notch(a) * 64 + notch(b) * 8 + notch(c);
const taps: Twist[] = wheels.flatMap((wheel) => [
  { wheel, by: 1 },
  { wheel, by: -1 },
]);
const banks = new Map<number, Map<number, { step: Twist; distance: number }>>();
// Index only the reachable faces. Start in the same connected component
// as zero even when the last gear train has a closed loop.
function table(id: number) {
  const done = banks.get(id);
  if (done) return done;
  const bank = new Map<number, { step: Twist; distance: number }>();
  const queue = [zero];
  bank.set(0, { step: taps[0], distance: 0 });
  for (const state of queue) {
    const distance = bank.get(code(state))!.distance + 1;
    for (const t of taps) {
      const next = turn(id, state, t);
      const index = code(next);
      if (bank.has(index)) continue;
      bank.set(index, { step: { wheel: t.wheel, by: t.by === 1 ? -1 : 1 }, distance });
      queue.push(next);
    }
  }
  banks.set(id, bank);
  return bank;
}
export function guide(id: number, state: Wheels) {
  if (!aligned(state)) return table(id).get(code(state));
}
export function startPosition(id: number): Wheels {
  // The opening teaches one click per ring. Later films reward planning
  // and let players compare solutions on repeat visits.
  const starts: Wheels[] = [
    [2, 1, -1],
    [2, -1, 3],
    [1, 2, 1],
    [-3, -2, 4],
    [3, 2, 3],
    [-1, 3, -3],
    [-2, 3, -3],
    [-1, -3, -4],
    [1, -1, 1],
    [-2, 4, 2],
  ];
  return starts[id];
}
