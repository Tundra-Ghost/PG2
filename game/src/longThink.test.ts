import { describe, expect, it } from 'vitest';
import { LONG_THINK_MS, longThinkDelay } from './longThink';

describe('"Thinking hard…" cue timing', () => {
  it('counts 2 s of real search, after the bot\'s own pause', () => {
    expect(longThinkDelay(350)).toBe(350 + LONG_THINK_MS);
    expect(longThinkDelay(1350)).toBe(1350 + LONG_THINK_MS);
    expect(longThinkDelay(0)).toBe(LONG_THINK_MS);
  });
});
