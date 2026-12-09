import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, pickBlocker } from '@pigeon-chess/game-core';
import { pickNote } from './draftNotes';

describe('draft pick notes', () => {
  it('says how many points a card is short, from the rules\' own over-budget reason', () => {
    // A real over-budget case: picks that leave 1 point, then a card that costs more.
    const priced = ALL_MODIFIERS.filter(c => c.prototypeRules && c.cost > 0);
    const four = priced.find(c => c.cost === 4)!;
    const three = priced.find(c => c.cost === 3 && c.category !== four.category)!;
    const two = priced.find(c => c.cost === 2 && c.category !== four.category && c.category !== three.category)!;
    const ids = new Set(ALL_MODIFIERS.map(c => c.id));
    const reason = pickBlocker(two, [four.id, three.id], [], ids);
    expect(reason).toMatch(/^Over budget/);
    expect(pickNote(reason, two.cost, 1)).toBe('Needs 1 more pt: 1 left.');
    expect(pickNote(reason, 3, 1)).toBe('Needs 2 more pts: 1 left.');
  });

  it('leaves every other reason as the rules wrote it', () => {
    expect(pickNote('Your draft is full (5 modifiers).', 2, 1)).toBe('Your draft is full (5 modifiers).');
    expect(pickNote(null, 2, 1)).toBeNull();
  });
});
