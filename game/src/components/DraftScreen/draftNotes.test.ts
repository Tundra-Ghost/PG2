import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, pickBlocker } from '@pigeon-chess/game-core';
import { noteAddsDetail, pickNote, pointsLeftText, shortNote, usedText } from './draftNotes';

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

  it('gives a blocked Draft button a few words for why', () => {
    expect(shortNote('Needs 1 more pt: 1 left.')).toBe('Needs 1 more pt');
    expect(shortNote('Needs 3 more pts: 1 left.')).toBe('Needs 3 more pts');
    expect(shortNote('Shares squares with Thinking With Portals, already in this match.')).toBe('Clashes');
    expect(shortNote('Does not work with Respawn, already in this match.')).toBe('Clashes');
    expect(shortNote('Does not work with The Floor Is Lava.')).toBe('Clashes');
    expect(shortNote('Egg already claimed this shared modifier.')).toBe('Taken by Egg');
    expect(shortNote('Your draft is full (5 modifiers).')).toBe('Draft full');
    expect(shortNote('You already have 2 from this category.')).toBe('Category full');
    expect(shortNote('Needs a fog card in the match first.')).toBe('Needs a card first');
    expect(shortNote('Wait for Egg.')).toBe('Wait for Egg');
    expect(shortNote('Not in Ranked.')).toBe('Not in Ranked');
    expect(shortNote('Not in online games: they have no clock.')).toBe('Not online');
    expect(shortNote('Banned in 2v1.')).toBe('Not in 2v1');
    expect(shortNote('Not open right now.')).toBe('Not here');
    expect(shortNote('Robin has it.')).toBe('Taken by Robin');
    expect(shortNote('You already claimed this shared modifier.')).toBe('Taken by you');
    expect(shortNote('Another player has it.')).toBe('Taken by another player');
    expect(shortNote('Something new.')).toBe("Can't draft");
  });
});

describe('noteAddsDetail', () => {
  it('hides a reason that only repeats the button', () => {
    expect(noteAddsDetail('Your draft is full (5 modifiers).')).toBe(false);
    expect(noteAddsDetail('You already have 2 from this category.')).toBe(false);
    expect(noteAddsDetail('Wait for Egg.')).toBe(false);
    expect(noteAddsDetail('Your draft is done.')).toBe(false);
  });
  it('keeps a reason with more to say', () => {
    expect(noteAddsDetail('Needs 1 more pt: 1 left.')).toBe(true);
    expect(noteAddsDetail('Shares squares with Thinking With Portals, already in this match.')).toBe(true);
    expect(noteAddsDetail('Needs a fog card in the match first.')).toBe(true);
  });
});

describe('pointsLeftText', () => {
  it('says left or over', () => {
    expect(pointsLeftText(3)).toBe('3 pts left');
    expect(pointsLeftText(0)).toBe('0 pts left');
    expect(pointsLeftText(-2)).toBe('2 pts over');
    expect(pointsLeftText(-1, false)).toBe('1 point over');
    expect(pointsLeftText(1)).toBe('1 pt left');
    expect(pointsLeftText(5, false)).toBe('5 points left');
  });
});

describe('usedText', () => {
  it('says "back" when cursed cards gave points back, never "-N used"', () => {
    expect(usedText(-2)).toBe('+2 back');
    expect(usedText(0)).toBe('0 used');
    expect(usedText(3)).toBe('3 used');
  });
});
