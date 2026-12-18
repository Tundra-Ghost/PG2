import { expect, it } from 'vitest';
import { blank, fresh } from '../campaign';
import { backup, readBackup, replaceCampaign } from '../travel';
import type { Archive } from '../archive';
import {
  advance,
  boardFerry,
  combineBooks,
  dropOff,
  evidence,
  freshBook,
  marks,
  nudge,
  order,
  pins,
  printTag,
  type Satchel,
} from './ledger';

it('each ticket has a unique solution that can be reconstructed with no sound, colour or prior knowledge', () => {
  const arrangements = Array.from({ length: 24 }, (_, key) => order(key));
  expect(new Set(arrangements.map((a) => a.join(''))).size).toBe(24);
  for (let key = 0; key < 24; key++) {
    const [a, b, c, d] = order(key);
    const valid = arrangements.filter(
      (p) =>
        p.indexOf(b) === p.indexOf(a) + 1 &&
        p.indexOf(c) > p.indexOf(b) &&
        p[3] !== c &&
        (p[0] === d || p[3] === d),
    );
    expect(valid).toEqual([order(key)]);
    expect(evidence(key).join(' ')).not.toMatch(/undefined/);
    let book = freshBook(key);
    expect(printTag(book)).toBe(book);
    for (let i = 0; i < 4; i++)
      for (let n = 0; n < order(key)[i]; n++) {
        expect(nudge(book)).toContain(marks[order(key)[i]]);
        book = advance(book, i);
      }
    expect(pins(book)).toBe(4);
    expect(printTag(book).solved).toBe(true);
  }
});
it('only marks earned shifts, and allows a cleaner second attempt without undoing later progress', () => {
  const b = freshBook(7),
    solved = printTag({ ...b, dials: order(b.key) });
  expect(dropOff(b, 0, false)).toBe(b);
  expect(dropOff(solved, 1, true)).toBe(solved);
  expect(boardFerry(solved, 0)).toBe(solved);
  const next = dropOff(dropOff(solved, 0, false), 1, true);
  expect(dropOff(next, 0, true)).toMatchObject({ passed: 2, clean: [1, 0] });
});
it('moves the ticket and solved marks across devices alongside the actual campaign save', () => {
  const archive = (washBook?: Satchel): Archive => ({
    version: 2,
    slots: { campaign: fresh('campaign') },
    meta: { ...blank(), ...(washBook ? { laundry: true, washBook } : {}) },
  });
  const unsolved = advance(freshBook(4), 2);
  const first = printTag({ ...freshBook(1), dials: order(1) });
  const passed = dropOff(first, 0, true);
  const upload = readBackup(backup(archive(passed)));
  expect(replaceCampaign(archive(), upload).meta).toMatchObject({ laundry: true, washBook: passed });
  expect(replaceCampaign(archive(unsolved), upload).meta.washBook).toEqual(passed);
  expect(combineBooks(unsolved, freshBook(6))).toBeDefined();
  expect(() => backup(archive({ ...passed, clean: [4] }))).toThrow();
  expect(() => backup(archive({ ...passed, dials: [0, 0, 0, 0] }))).toThrow();
  expect(() => backup(archive({ ...passed, solved: false }))).toThrow();
});
