import { describe, expect, it } from 'vitest';
import { dev2v1Outcome } from './dev2v1';

describe('dev 2v1 end shortcut', () => {
  it('reads win or lose in a dev build', () => {
    expect(dev2v1Outcome('?dev2v1=win', true)).toBe('win');
    expect(dev2v1Outcome('?team=ABCDE&dev2v1=LOSE', true)).toBe('lose');
    expect(dev2v1Outcome('?dev2v1=draw', true)).toBeNull();
    expect(dev2v1Outcome('', true)).toBeNull();
  });

  it('never works in a production build', () => {
    expect(dev2v1Outcome('?dev2v1=win', false)).toBeNull();
    expect(dev2v1Outcome('?dev2v1=lose', false)).toBeNull();
  });
});
