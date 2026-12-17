import { describe, expect, it } from 'vitest';
import { addMark, blankBook, strike, validate } from './stampBook';
import { hours, lead, collection, stamps, tracings, type Mark } from './reliquary';
import type { Find } from './finds';

describe('The cabinet clock', () => {
  it('accepts every ordering of three unrelated marks, even when the hand visits an hour twice', () => {
    const all = Object.keys(stamps) as Mark[];
    let valid = 0;
    for (const a of all)
      for (const b of all)
        for (const c of all) {
          const marks = [a, b, c];
          const book = marks.reduce(addMark, blankBook());
          if (new Set(marks.map((id) => stamps[id])).size < 3) {
            expect(book.marks.length).toBeLessThan(3);
            expect(strike(book, 1)).toBe(book);
            continue;
          }
          valid++;
          expect(addMark(book, 'signal')).toBe(book);
          let n = 12;
          const route = marks.map((m) => {
            const sign = Math.sign(stamps[m]);
            for (let i = 0; i < Math.abs(stamps[m]); i++) {
              n += sign;
              if (n === 0) n = 12;
              if (n === 13) n = 1;
            }
            return n;
          });
          expect(hours(marks)).toEqual(route);
          let save = book;
          for (const [i, hour] of route.entries()) {
            expect(strike(save, hour === 1 ? 12 : 1)).toBe(save);
            expect(validate(save, new Set(marks))).toEqual(save);
            save = strike(save, hour);
            expect(save.correct).toBe(i + 1);
          }
        }
    expect(valid).toBe(462);
  });
  it('keeps both lamps as souvenirs but gives one clock impression', () => {
    const finds = new Set<Find>(['west', 'east', 'fare']);
    expect(collection(finds)).toEqual(['east', 'west', 'fare']);
    expect(tracings(finds)).toEqual(['east']);
    expect(lead(finds, 'west')).toBeDefined();
  });
  it('never consumes an unearned mark, repeats a key or trusts forged solved progress', () => {
    const finds = new Set<Find>(['signal', 'ticket', 'window', 'nightline']);
    const marks = ['signal', 'window', 'nightline'];
    for (const bad of [
      undefined,
      null,
      ['window'],
      { marks: ['toString'] },
      { marks: ['ticket'] },
      { marks: ['extra'] },
      { marks: ['window', 'window'] },
    ]) {
      expect(validate(bad, finds)).toEqual(blankBook());
    }
    for (const correct of [3, '1', 0.1, -1, Infinity]) {
      expect(validate({ marks, correct }, finds)).toEqual({ marks, correct: 0 });
    }
    expect(validate({ marks, correct: 1 }, finds)).toEqual({ marks, correct: 1 });
    expect(validate({ marks, correct: 2 }, new Set())).toEqual(blankBook());
  });
});
