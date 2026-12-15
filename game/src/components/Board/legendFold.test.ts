import { describe, expect, it } from 'vitest';
import { legendFolds } from './legendFold';

describe('legendFolds', () => {
  it('keeps one or two lines open', () => {
    expect(legendFolds(18, 18, 4, true)).toBe(false);
    expect(legendFolds(40, 18, 4, true)).toBe(false);
  });

  it('folds three lines or more on a phone', () => {
    expect(legendFolds(62, 18, 4, true)).toBe(true);
  });

  it('never folds off phones', () => {
    expect(legendFolds(200, 18, 4, false)).toBe(false);
  });
});
