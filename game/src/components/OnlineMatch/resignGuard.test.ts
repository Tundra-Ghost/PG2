import { describe, expect, it } from 'vitest';
import { RESIGN_CONFIRM_GUARD_MS, resignConfirmReady } from './OnlineMatch';

describe('resign confirm guard', () => {
  it('ignores a tap on the confirm Resign right after it opens (a double tap)', () => {
    expect(resignConfirmReady(1000, 1000)).toBe(false);
    expect(resignConfirmReady(1000, 1000 + RESIGN_CONFIRM_GUARD_MS - 1)).toBe(false);
  });

  it('accepts a deliberate second tap', () => {
    expect(resignConfirmReady(1000, 1000 + RESIGN_CONFIRM_GUARD_MS)).toBe(true);
    expect(resignConfirmReady(1000, 3000)).toBe(true);
  });
});
