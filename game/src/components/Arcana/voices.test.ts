import { expect, it } from 'vitest';
import { combinations, modifiers } from '../Roost/winterRules';
import { patrons, voices } from './voices';

it('gives every named pair a distinct engraving that fits the album', () => {
  expect(Object.keys(voices).sort()).toEqual(combinations.map(({ id }) => id).sort());
  expect(new Set(Object.values(voices)).size).toBe(combinations.length);
  for (const [id, text] of Object.entries(voices)) {
    expect(text.trim(), id).toBeTruthy();
    expect(text.length, id).toBeLessThan(145);
  }
});

it('links each Guild family to the next, leaving the dealer outside the circle', () => {
  const families = [...new Set(combinations.map(({ pair }) => modifiers[pair[0]][4]))];
  expect(patrons).toHaveLength(families.length + 1);
  expect(patrons[families.length].name).toBe('The Ninth');
  families.forEach((family, index) => {
    const memories = combinations.filter(({ pair }) => modifiers[pair[0]][4] === family).map(({ id }) => voices[id]);
    const next = patrons[(index + 1) % families.length];
    expect(memories, family).toHaveLength(3);
    expect(memories.filter((text) => text.includes(next.name)), family).toHaveLength(1);
  });
});
