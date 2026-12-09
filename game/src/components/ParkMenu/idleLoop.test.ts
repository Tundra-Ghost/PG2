import { describe, expect, it } from 'vitest';
import { IDLE_MS, nextIdle } from './idleLoop';

describe('park idle moves', () => {
  it('waits 3 to 6 s between moves at Normal speed, never on a fixed beat', () => {
    expect(nextIdle(() => 0, 1).gap).toBe(3000);
    expect(nextIdle(() => 0.999, 1).gap).toBeCloseTo(5997);
  });

  it('plays a glint or a bob, for its own length', () => {
    const seq = (a: number, b: number) => { const xs = [a, b]; return () => xs.shift()!; };
    expect(nextIdle(seq(0.5, 0.1), 1)).toMatchObject({ move: 'glint', ms: IDLE_MS.glint });
    expect(nextIdle(seq(0.5, 0.9), 1)).toMatchObject({ move: 'bob', ms: IDLE_MS.bob });
  });

  it('scales gaps and moves with Animation Speed', () => {
    const relaxed = nextIdle(() => 0.2, 1.4);
    const fast = nextIdle(() => 0.2, 0.6);
    expect(relaxed.gap).toBeCloseTo(nextIdle(() => 0.2, 1).gap * 1.4);
    expect(fast.ms).toBeCloseTo(IDLE_MS.glint * 0.6);
  });
});
