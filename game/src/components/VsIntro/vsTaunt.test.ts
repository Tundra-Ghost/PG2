import { describe, expect, it } from 'vitest';
import { storyTaunt } from './vsTaunt';

describe('storyTaunt', () => {
  it('picks one of the opponent’s lines, the same for the same seed', () => {
    const a = storyTaunt('npc:wren', 7);
    expect(a).toBeTruthy();
    expect(storyTaunt('wren', 7)).toBe(a);
  });
  it('is null for someone with no lines', () => {
    expect(storyTaunt('npc:no-such-npc', 1)).toBeNull();
  });
});
