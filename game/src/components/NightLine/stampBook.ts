import { registerLocalReset } from '../../accountReset';
import { hours, isMark, stamps, type Exhibit, type Mark } from './reliquary';
import type { Find } from './finds';

export type Book = { marks: Mark[]; correct: number };
export const blankBook = (): Book => ({ marks: [], correct: 0 });
const key = 'pigeon-chess:platform:1:marks';
let local: Book | undefined;

export function addMark(book: Book, mark: Mark): Book {
  if (book.marks.length === 3 || book.marks.some((id) => stamps[id] === stamps[mark])) return book;
  return { ...book, marks: [...book.marks, mark] };
}

export function strike(book: Book, hour: number): Book {
  if (book.marks.length !== 3 || hours(book.marks)[book.correct] !== hour) return book;
  return { ...book, correct: book.correct + 1 };
}

export function validate(value: unknown, finds: ReadonlySet<Find>): Book {
  const out = blankBook();
  if (typeof value !== 'object' || !value) return out;
  const { marks, correct } = value as Record<string, unknown>;
  if (!Array.isArray(marks) || marks.length > 3) return out;
  let restored = out;
  for (const key of marks) {
    if (typeof key !== 'string' || !finds.has(key as Find) || !isMark(key as Exhibit)) return out;
    const next = addMark(restored, key as Mark);
    if (next === restored) return out;
    restored = next;
  }
  if (marks.length === 3 && (correct === 1 || correct === 2)) restored.correct = correct;
  return restored;
}

export function openBook(finds: ReadonlySet<Find>): Book {
  if (local) return validate(local, finds);
  try {
    const raw = sessionStorage.getItem(key);
    if (raw && raw.length <= 128) return validate(JSON.parse(raw), finds);
  } catch {
    // Marks can be pressed again, even if storage is disabled.
  }
  return blankBook();
}

export function keepBook(book?: Book) {
  local = book;
  try {
    if (book) sessionStorage.setItem(key, JSON.stringify(book));
    else sessionStorage.removeItem(key);
  } catch {
    // Navigation inside the park keeps the in-memory impression.
  }
}

// The cold-start hook in clearPages also covers a reset before the case is opened.
registerLocalReset('clock impressions', () => keepBook());
