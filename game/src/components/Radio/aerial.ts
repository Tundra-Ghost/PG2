// One knight, three calls, five jumps. Relays burn out after use, so only
// one of the two approaches to the second call leaves a route to the third.
export const calls = ['b5', 'c2', 'e2'];
export const frequency = 1017;
export const dial = (value: number) => (value / 10).toFixed(1);
export const address = (i: number) => 'abcde'[i % 5] + (5 - Math.floor(i / 5));
const valid = (i: number) => Number.isInteger(i) && i >= 0 && i < 25;
export function jump(from: number, to: number) {
  if (!valid(from) || !valid(to)) return false;
  const dx = (to % 5) - (from % 5);
  const dy = Math.floor(to / 5) - Math.floor(from / 5);
  return dx * dx + dy * dy === 5;
}

export const relays = [12, 1, 10, 17, 8, 19];
export function assist(path: number[]) {
  if (path.length >= relays.length) return 'The line is open.';
  if (path.some((p, i) => p !== relays[i])) return 'Back up one jump. You’ll need a fresh relay later.';
  return 'Try ' + address(relays[path.length]) + '.';
}

export function connect(path: number[], to: number) {
  if (path.length >= 6) return { path, problem: '' };
  if (!jump(path[path.length - 1], to))
    return { path, problem: 'A knight jumps two squares, then one across.' };
  if (path.includes(to)) return { path, problem: 'Already lit. Each relay works once.' };
  const beat = path.length % 2;
  const next = calls[Math.floor(path.length / 2)];
  if (beat && address(to) !== next)
    return { path, problem: 'Wrong signal. Land on ' + next + ' for this call.' };
  if (!beat && !jump(to, relays[path.length + 1]))
    return { path, problem: 'Out of range. Pick a relay one jump from ' + next + '.' };
  return { path: [...path, to], problem: '' };
}
