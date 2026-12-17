// Reverse gears link neighbouring type drums. The rightmost wheel turns alone.
const ring = 'CROWK';
export const start = 'CROW';
export const answer = 'ROOK';
export const misprints: Readonly<Record<string, string>> = {
  COOK: 'Kitchen edition · The rook has left to open a bakery.',
  CORK: 'Shipping news · A crate of bishops has washed ashore in Ireland.',
  WORK: 'Labour desk · The editor is delighted to hear it.',
  ROCK: 'Geology · A new breed of dove has been sighted in the park.',
};
export function step(line: string, index: number): string {
  if (index < 0 || index >= 4) return line;
  return [...line]
    .map((letter, n) => {
      const delta = n === index ? 1 : n === index + 1 ? -1 : 0;
      return ring[(ring.indexOf(letter) + delta + ring.length) % ring.length];
    })
    .join('');
}
export function nextLetter(letter: string) {
  return ring[(ring.indexOf(letter) + 1) % ring.length];
}
export function help(line: string) {
  const lever = [...line].findIndex((letter, n) => letter !== answer[n]);
  if (lever < 0) return;
  const times = (ring.indexOf(answer[lever]) - ring.indexOf(line[lever]) + ring.length) % ring.length;
  return { lever, times };
}
