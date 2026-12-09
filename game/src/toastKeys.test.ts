import { describe, expect, it } from 'vitest';
import { toastKey } from './toastKeys';

describe('toastKey', () => {
  it('never gives the achievement and unlock popups the same key', () => {
    expect(toastKey('achievement', undefined)).not.toBe(toastKey('unlock', undefined));
    expect(toastKey('achievement', null)).not.toBe(toastKey('unlock', null));
    expect(toastKey('achievement', 'first-win')).not.toBe(toastKey('unlock', 'first-win'));
  });

  it('changes with the popup, so the next one starts fresh', () => {
    expect(toastKey('unlock', 'a')).not.toBe(toastKey('unlock', 'b'));
  });
});
