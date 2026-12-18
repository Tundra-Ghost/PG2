import { expect, it, vi } from 'vitest';
import { combinations, modifiers } from '../Roost/winterRules';
import { stampBook } from '../stampBook';
import { earned, facets, guild, labels, prefix, resolved, witness } from './album';

it('witnesses each of the 24 real winning pairs, including an unrelated middle card', () => {
  expect(facets).toHaveLength(8);
  expect(facets.every((group) => group.length === 3)).toBe(true);
  for (const combo of combinations) {
    const [a, b] = combo.pair;
    expect(modifiers[a][4]).toBe(modifiers[b][4]);
    expect(facets[guild(combo.id)]).toContain(combo);
    const third = combinations.find((c) => c.id !== combo.id)!.pair[0];
    expect(witness({ handVersion: 2, phase: 'won', rules: [b, third, a] })).toBe(combo);
    expect(witness({ phase: 'won', rules: [b, third, a] })).toBeUndefined();
    expect(witness({ handVersion: 2, phase: 'lost', rules: [b, third, a] })).toBeUndefined();
    expect(witness({ handVersion: 2, phase: 'won', rules: [b, a] })).toBeUndefined();
  }
  expect(witness({ handVersion: 2, phase: 'won', rules: ['rocket', 'ward', 'alarm'] })?.id).toBe('pendulum');
  expect(witness({ handVersion: 2, phase: 'won', rules: ['rocket', 'ward', 'escort'] })).toBeUndefined();
  expect(witness({ handVersion: 2, phase: 'won' })).toBeUndefined();
});

it('collects testimony across two tabs without touching any save or crediting an ending twice', () => {
  const raw = '{"version":2,"slots":{},"meta":{}}';
  const key = 'pigeon-chess:roost:1';
  const db = new Map([
    [key, raw],
    [prefix + 'pardon', 'no'],
  ]);
  const store = {
    getItem: (k: string) => db.get(k) ?? null,
    setItem: (k: string, v: string) => db.set(k, v),
  };
  const a = stampBook(prefix, labels, () => store);
  const b = stampBook(prefix, labels, () => store);
  const changed = vi.fn();
  const off = a.subscribe(changed);
  expect(resolved(a.read())).toBe(false);
  b.read();
  a.add('convoy', 'convoy');
  a.add('convoy');
  expect(changed).toHaveBeenCalledTimes(1);
  b.add('hoarders', 'expose');
  off();
  a.refresh();
  b.refresh();
  expect(a.read()).toEqual(b.read());
  expect(earned(a.read()).map((c) => c.id)).toEqual(['convoy', 'hoarders']);
  expect(resolved(a.read())).toBe(true);
  expect(changed).toHaveBeenCalledTimes(1);
  expect(db.get(key)).toBe(raw);
  expect(db.size).toBe(5);
});

it('retains temporary cards and resets cleanly without browser storage', () => {
  const book = stampBook(prefix, labels, () => {
    throw new Error('Storage denied');
  });
  book.add('citadel', 'pardon');
  expect(book.temporary()).toBe(true);
  book.refresh();
  expect(resolved(book.read())).toBe(true);
  expect(earned(book.read())).toHaveLength(1);
  book.reset();
  expect(book.read().size).toBe(0);
});
