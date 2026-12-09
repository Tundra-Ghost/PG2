import { describe, expect, it } from 'vitest';
import { nextRadioIndex, radioTabStop } from './radioGroup';

// Animation Speed: Relaxed, Normal, Fast (#962).
const none = [false, false, false];

describe('nextRadioIndex', () => {
  it('moves with the arrow keys and wraps', () => {
    expect(nextRadioIndex('ArrowRight', 0, none)).toBe(1);
    expect(nextRadioIndex('ArrowDown', 1, none)).toBe(2);
    expect(nextRadioIndex('ArrowRight', 2, none)).toBe(0);
    expect(nextRadioIndex('ArrowLeft', 0, none)).toBe(2);
    expect(nextRadioIndex('ArrowUp', 2, none)).toBe(1);
  });

  it('goes to the first and last with Home and End', () => {
    expect(nextRadioIndex('Home', 2, none)).toBe(0);
    expect(nextRadioIndex('End', 0, none)).toBe(2);
  });

  it('skips disabled radios', () => {
    expect(nextRadioIndex('ArrowRight', 0, [false, true, false])).toBe(2);
    expect(nextRadioIndex('Home', 2, [true, false, false])).toBe(1);
    expect(nextRadioIndex('End', 0, [false, false, true])).toBe(1);
  });

  it('ignores other keys and groups with nothing enabled', () => {
    expect(nextRadioIndex('Tab', 0, none)).toBeNull();
    expect(nextRadioIndex('Enter', 0, none)).toBeNull();
    expect(nextRadioIndex('ArrowRight', 0, [true, true, true])).toBeNull();
  });
});

describe('radioTabStop', () => {
  it('puts the one Tab stop on the checked radio', () => {
    expect(radioTabStop([false, true, false], none)).toBe(1);
  });

  it('falls back to the first enabled radio when none is checked', () => {
    expect(radioTabStop([false, false, false], none)).toBe(0);
    expect(radioTabStop([false, false, false], [true, false, false])).toBe(1);
  });

  it('has no Tab stop when the whole group is off (Reduce Motion)', () => {
    expect(radioTabStop([true, false, false], [true, true, true])).toBeNull();
  });
});
