// Stencil coordinates start at the top left. Keep them independent of an
// open puzzle, editor, replay or equipment screen.
export const corners = [0, 5, 35, 30];
export const holes = [7, 28, 15, 20, 8, 13, 17];
export const edge = (n: number) => n < 6 || n >= 30 || n % 6 === 0 || n % 6 === 5;
export function symmetric(extra: number[]) {
  const cut = new Set([...holes, ...extra]);
  return cut.size === holes.length + 3 && [...cut].every((x) => cut.has(35 - x));
}

export function toggle(xs: number[], at: number, max: number) {
  if (xs.includes(at)) return xs.filter((n) => n !== at);
  if (xs.length >= max) return xs;
  return [...xs, at];
}

// Three marks on a film. Tilt them as a set. The labelled apertures
// distinguish a reflected image from a rotated one, including in grayscale.
export const marks = [1, 14, 23];
export type Pose = { turns: number; mirror: boolean };
export const firstPose: Pose = { turns: 1, mirror: true };
export function orient(at: number, pose: Pose) {
  let x = at % 5,
    y = Math.floor(at / 5);
  if (pose.mirror) x = 4 - x;
  for (let i = 0; i < pose.turns; ++i) [x, y] = [4 - y, x];
  return y * 5 + x;
}
export const turn = (p: Pose): Pose => ({ ...p, turns: (p.turns + 1) % 4 });
// Horizontal reflection in viewer space reverses rotation.
export const flip = (p: Pose): Pose => ({ mirror: !p.mirror, turns: (4 - p.turns) % 4 });
export const registered = (p: Pose) => marks.every((m) => orient(m, p) === m);

export function beam(a: number, b: number) {
  const x = Math.abs((a % 4) - (b % 4)),
    y = Math.abs(Math.floor(a / 4) - Math.floor(b / 4));
  return x === 0 || y === 0 || x === y;
}
export function crossing(lights: number[]) {
  return lights.filter((a) => lights.some((b) => b !== a && beam(a, b)));
}
export function clear(lights: number[]) {
  return (
    lights.length === 4 &&
    new Set(lights).size === 4 &&
    lights.includes(13) &&
    lights.every((n) => Number.isInteger(n) && n >= 0 && n < 16) &&
    !crossing(lights).length
  );
}
export const coord = (n: number, w: number) => 'abcdefgh'[n % w] + (w - Math.floor(n / w));
