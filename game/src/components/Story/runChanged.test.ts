import { describe, expect, it } from 'vitest';
import { runChanged } from './StoryScreen';

const rec = (id: string, n: number) => ({ record: { id, actions: Array.from({ length: n }, () => ({ t: 'leave' })) } }) as never;

describe('a tab never writes over a run another tab moved on', () => {
  it("sees another tab's choices, a new run, or a cleared run", () => {
    expect(runChanged(rec('a', 3), rec('a', 3))).toBe(false);
    expect(runChanged(rec('a', 3), rec('a', 5))).toBe(true);
    expect(runChanged(rec('a', 3), rec('b', 3))).toBe(true);
    expect(runChanged(rec('a', 3), { record: null } as never)).toBe(true);
    expect(runChanged({ record: null } as never, { record: null } as never)).toBe(false);
  });
});
