/** The press and the six shifts are a separate, non-monetary record.
 * Nothing here holds a live board, a campaign move, or an item grant. */
export type Satchel = {
  key: number;
  dials: number[];
  solved: boolean;
  passed: number;
  clean: number[];
  endings: number[];
};

export const marks = ['feather', 'key', 'bell', 'crown'] as const;
export const shifts = 6;
export const pinCount = marks.length;

export function freshBook(seed: number): Satchel {
  return { key: Math.abs(seed) % 24, dials: [0, 0, 0, 0], solved: false, passed: 0, clean: [], endings: [] };
}

/** Each ticket is one of 4! arrangements. The ticket, clues and hint
 * always come from the same word, even after an archive merge. */
export function order(key: number) {
  const unused = [0, 1, 2, 3],
    sequence: number[] = [];
  while (unused.length) {
    const index = key % unused.length;
    key = Math.floor(key / unused.length);
    sequence.push(unused.splice(index, 1)[0]);
  }
  return sequence;
}

export function evidence(key: number) {
  const [a, b, c, d] = order(key).map((i) => marks[i]);
  return [
    'Each mark appears once. Read left to right.',
    'The ' + a + ' sits immediately left of the ' + b + '.',
    'The ' + c + ' comes after the ' + b + ' and never sits at an end.',
    'The ' + d + ' guards one end.',
  ];
}
export function pins({ key, dials }: Satchel) {
  return order(key).filter((mark, i) => dials[i] === mark).length;
}
export function nudge({ key, dials }: Satchel) {
  const answer = order(key);
  const first = answer.findIndex((x, i) => dials[i] !== x);
  return first < 0
    ? 'The pattern is ready. Pull the handle.'
    : 'Set wheel ' + (first + 1) + ' to the ' + marks[answer[first]] + '.';
}
export function advance(book: Satchel, slot: number) {
  if (book.solved || !Number.isInteger(slot) || slot < 0 || slot >= pinCount) return book;
  return { ...book, dials: book.dials.map((d, i) => (i === slot ? (d + 1) % pinCount : d)) };
}
export function printTag(book: Satchel) {
  return book.solved || pins(book) !== pinCount ? book : { ...book, solved: true };
}
export function dropOff(book: Satchel, shift: number, clean: boolean) {
  if (!book.solved || shift < 0 || shift >= shifts || shift > book.passed || !Number.isInteger(shift))
    return book;
  return {
    ...book,
    passed: Math.max(book.passed, shift + 1),
    clean: clean && !book.clean.includes(shift) ? [...book.clean, shift] : book.clean,
  };
}
export function boardFerry(book: Satchel, choice: 0 | 1) {
  if (book.passed !== shifts || book.endings.includes(choice)) return book;
  return { ...book, endings: [...book.endings, choice] };
}
export function combineBooks(a: Satchel | undefined, b: Satchel | undefined) {
  if (!a || !b) return a ?? b;
  // Keep local work on the dial until the other device solves it.
  const source = !a.solved && b.solved ? b : a;
  return {
    ...source,
    passed: Math.max(a.passed, b.passed),
    clean: [...new Set([...a.clean, ...b.clean])],
    endings: [...new Set([...a.endings, ...b.endings])],
  };
}
